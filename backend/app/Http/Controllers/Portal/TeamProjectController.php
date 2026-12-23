<?php

namespace App\Http\Controllers\Portal;

use App\Http\Requests\Admin\StoreProjectRequest;
use App\Http\Requests\Admin\UpdateProjectRequest;
use App\Http\Resources\TeamProjectResource;
use App\Models\Member;
use App\Models\Project;
use App\Models\ProjectReview;
use App\Support\ProjectWorkflow as Workflow;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** Ruang kerja proyek di panel anggota: ketua mengelola, kontributor membaca dan mengonfirmasi. */
class TeamProjectController
{
    public function index(Request $request)
    {
        $me = $request->user()->member->id;

        return TeamProjectResource::collection(Project::with(TeamProjectResource::relations())
            ->where(fn ($q) => $q->where('lead_member_id', $me)
                ->orWhereHas('members', fn ($m) => $m->whereKey($me)->where('project_member.status', '!=', Project::MEMBER_DECLINED)))
            ->latest('updated_at')->latest('id')->get());
    }

    public function show(int $id)
    {
        $project = Project::findOrFail($id);
        Gate::authorize('view', $project);

        return TeamProjectResource::fresh($project);
    }

    public function store(Request $request)
    {
        $member = $request->user()->member;
        $data = $this->content(new StoreProjectRequest, $request->all() + ['tone' => 'blue']);
        $contribution = $request->validate(['contribution' => 'nullable|string|max:100'])['contribution'] ?? null;

        return DB::transaction(function () use ($member, $data, $contribution) {
            Workflow::validateMedia(new Project, $member, $data);
            $project = new Project(Arr::only($data, Workflow::LEAD_FIELDS));
            $project->status = Project::STATUS_DRAFT;
            $project->sort_order = (int) Project::max('sort_order') + 1;
            $project->save();
            Workflow::syncGallery($project, $data['gallery'] ?? []);
            Workflow::appoint($project, $member->id);
            $project->members()->updateExistingPivot($member->id, ['contribution' => $contribution]);

            return TeamProjectResource::fresh($project)->response()->setStatusCode(201);
        });
    }

    public function update(Request $request, int $id)
    {
        return $this->managed($id, function (Project $project) use ($request) {
            Workflow::check($project, $this->versions($request));
            Workflow::ensureUnlocked($project);
            abort_if($project->draft !== null && $project->draft_base !== $project->version && ! $request->boolean('rebase'), 409, 'Versi terbit berubah. Tinjau kembali perubahanmu.');
            $data = $this->content(new UpdateProjectRequest, $request->all());
            Workflow::validateMedia($project, $request->user()->member, $data);
            Workflow::save($project, $data);
        });
    }

    /** Hapus proyek yang belum pernah terbit. Admin masih bisa memulihkannya dari Tempat Sampah. */
    public function destroy(int $id)
    {
        $this->managed($id, function (Project $project) {
            abort_if($project->published_at !== null || $project->status !== Project::STATUS_DRAFT, 409, 'Proyek yang pernah terbit hanya bisa ditarik lewat admin.');
            Workflow::ensureUnlocked($project);
            $project->delete();
        }, false);

        return response()->noContent();
    }

    public function discard(Request $request, int $id)
    {
        return $this->managed($id, function (Project $project) use ($request) {
            Workflow::check($project, $this->versions($request));
            Workflow::ensureUnlocked($project);
            Workflow::clearDraft($project);
        });
    }

    public function submit(Request $request, int $id)
    {
        $kind = $request->validate(['kind' => ['nullable', Rule::in(ProjectReview::KINDS)]])['kind'] ?? ProjectReview::KIND_PUBLISH;

        return $this->managed($id, function (Project $project) use ($request, $kind) {
            Workflow::check($project, $this->versions($request));
            Workflow::ensureUnlocked($project);
            $published = $project->status === Project::STATUS_PUBLISHED;
            if ($kind === ProjectReview::KIND_ARCHIVE) {
                abort_unless($published, 409, 'Hanya proyek terbit yang bisa ditarik.');
            } else {
                abort_if($published && ! Workflow::changes($project), 409, 'Belum ada perubahan untuk diajukan.');
                Workflow::ensureComplete($project);
            }
            $project->reviews()->create(['user_id' => $request->user()->id, 'kind' => $kind]);
            $request->user()->member->record("Proyek \"{$project->title}\" diajukan");
        });
    }

    public function cancel(int $id)
    {
        return $this->managed($id, function (Project $project) {
            $review = $project->pendingReview()->first();
            abort_unless($review, 409, 'Tidak ada pengajuan yang menunggu.');
            $review->update(['status' => ProjectReview::STATUS_CANCELLED]);
        });
    }

    /** Anggota yang bisa diundang: mereka yang punya akun untuk menjawab. */
    public function colleagues(Request $request)
    {
        return ['data' => Member::whereNotNull('user_id')->whereKeyNot($request->user()->member->id)->orderBy('name')->get(['id', 'name', 'role'])];
    }

    public function invite(Request $request, int $id)
    {
        $data = $request->validate([
            'member_id' => ['required', 'integer', Rule::exists('members', 'id')->whereNull('deleted_at')->whereNotNull('user_id')],
            'contribution' => 'nullable|string|max:100',
        ], ['member_id.exists' => 'Anggota ini belum punya akun untuk menerima undangan.']);

        return $this->managed($id, function (Project $project) use ($data) {
            $current = $project->members()->find($data['member_id']);
            abort_if($current && $current->pivot->status !== Project::MEMBER_DECLINED, 409, 'Anggota ini sudah ada di tim.');
            $project->members()->syncWithoutDetaching([$data['member_id'] => [
                'contribution' => $data['contribution'] ?? null,
                'status' => Project::MEMBER_INVITED,
                'sort_order' => Workflow::nextOrder($project),
            ]]);
        });
    }

    public function remove(int $id, int $memberId)
    {
        return $this->managed($id, function (Project $project) use ($memberId) {
            abort_if($memberId === $project->lead_member_id, 409, 'Serahkan jabatan ketua sebelum keluar dari proyek.');
            abort_unless($project->members()->whereKey($memberId)->exists(), 404);
            $this->detach($project, $memberId);
        });
    }

    /** Jawaban atas undangan. Kontributor boleh mengoreksi perannya saat menerima. */
    public function respond(Request $request, int $id)
    {
        $data = $request->validate(['accept' => 'required|boolean', 'contribution' => 'nullable|string|max:100']);

        return $this->joined($id, function (Project $project, Member $me) use ($request, $data) {
            abort_unless($me->pivot->status === Project::MEMBER_INVITED, 409, 'Undangan sudah dijawab.');
            $accept = $request->boolean('accept');
            $changes = ['status' => $accept ? Project::MEMBER_ACCEPTED : Project::MEMBER_DECLINED];
            if ($accept && array_key_exists('contribution', $data)) {
                $changes['contribution'] = $data['contribution'];
            }
            $project->members()->updateExistingPivot($me->id, $changes);
            $me->record(($accept ? 'Menerima' : 'Menolak')." undangan proyek \"{$project->title}\"");
        });
    }

    public function leave(int $id)
    {
        return $this->joined($id, function (Project $project, Member $me) {
            abort_if($me->id === $project->lead_member_id, 409, 'Serahkan jabatan ketua sebelum keluar dari proyek.');
            $this->detach($project, $me->id);
            $me->record("Keluar dari proyek \"{$project->title}\"");
        });
    }

    /** Tawarkan jabatan ketua. Berlaku setelah penggantinya setuju; null membatalkan tawaran. */
    public function transfer(Request $request, int $id)
    {
        $target = $request->validate(['member_id' => 'present|nullable|integer'])['member_id'];

        return $this->managed($id, function (Project $project) use ($target) {
            $valid = $target === null || ((int) $target !== $project->lead_member_id
                && $project->members()->whereKey($target)->wherePivot('status', Project::MEMBER_ACCEPTED)->exists());
            if (! $valid) {
                throw ValidationException::withMessages(['member_id' => 'Pilih kontributor yang sudah menerima undangan.']);
            }
            $project->next_lead_member_id = $target;
            $project->save();
        });
    }

    public function answerTransfer(Request $request, int $id)
    {
        $request->validate(['accept' => 'required|boolean']);

        return $this->joined($id, function (Project $project, Member $me) use ($request) {
            abort_unless($project->next_lead_member_id === $me->id, 409, 'Tidak ada serah terima untukmu.');
            if ($request->boolean('accept')) {
                Workflow::appoint($project, $me->id);
            } else {
                $project->next_lead_member_id = null;
                $project->save();
            }
        });
    }

    private function managed(int $id, callable $action, bool $reply = true)
    {
        return DB::transaction(function () use ($id, $action, $reply) {
            $project = Workflow::find($id);
            Gate::authorize('manage', $project);
            $action($project);

            return $reply ? TeamProjectResource::fresh($project) : null;
        });
    }

    /** Tindakan anggota atas keanggotaannya sendiri. */
    private function joined(int $id, callable $action)
    {
        return DB::transaction(function () use ($id, $action) {
            $project = Workflow::find($id);
            Gate::authorize('view', $project);
            $action($project, $project->members()->findOrFail(request()->user()->member->id));

            return response()->noContent();
        });
    }

    private function detach(Project $project, int $memberId): void
    {
        $project->members()->detach($memberId);
        if ($project->next_lead_member_id === $memberId) {
            $project->next_lead_member_id = null;
            $project->save();
        }
    }

    private function versions(Request $request): array
    {
        return $request->validate(['version' => 'required|integer', 'draft_version' => 'required|integer']);
    }

    /** Aturan isi sama dengan editor admin, tanpa kolom yang hanya diatur admin. */
    private function content(StoreProjectRequest|UpdateProjectRequest $form, array $input): array
    {
        $rules = Arr::where($form->rules(), fn ($rule, $key) => in_array(explode('.', $key)[0], [...Workflow::LEAD_FIELDS, 'gallery'], true));
        foreach (['slug', 'status', 'is_featured', 'sort_order', 'seo_title', 'seo_description', 'members', 'lead_member_id'] as $key) {
            $rules[$key] = 'missing';
        }

        return Validator::make($input, $rules, $form->messages() + ['missing' => ':Attribute hanya bisa diatur admin.'], $form->attributes())->validate();
    }
}
