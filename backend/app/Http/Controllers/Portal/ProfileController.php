<?php

namespace App\Http\Controllers\Portal;

use App\Http\Requests\Admin\StoreMemberRequest;
use App\Http\Resources\MemberResource;
use App\Models\Media;
use App\Models\Member;
use App\Models\Project;
use App\Support\MemberProfiles as Profiles;
use App\Support\RichText;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

class ProfileController
{
    private function mine(): Member
    {
        return request()->user()->member()->lockForUpdate()->firstOrFail();
    }

    public function dashboard()
    {
        $m = $this->mine();
        $fields = ['name', 'role', 'photo_media_id', 'city', 'bio', 'about', 'skills', 'socials', 'email'];
        $completed = count(array_filter($m->only($fields))) + (int) $m->experiences()->exists();

        return ['profile' => new MemberResource($m->load('photo')->loadCount(['experiences', 'acceptedProjects as projects_count' => fn ($q) => $q->published()])),
            'experience_count' => $m->experiences_count, 'completion' => $completed * 10, 'draft' => $m->draft !== null, 'updated_at' => $m->updated_at,
            'awaiting' => Project::where(fn ($q) => $q->where('next_lead_member_id', $m->id)
                ->orWhereHas('members', fn ($t) => $t->whereKey($m->id)->where('project_member.status', Project::MEMBER_INVITED)))->count()];
    }

    public function show()
    {
        $m = $this->mine();
        $data = $m->draft ?? Profiles::snapshot($m);
        $data['experiences'] ??= [];
        $data['about_html'] = RichText::toHtml($data['about'] ?? null);
        $data['available'] = $data['is_available'];
        $data['photo'] = Media::find($data['photo_media_id'])?->toImage();
        foreach ($data['experiences'] as &$e) {
            $e['logo'] = Media::find($e['logo_media_id'] ?? null)?->toImage();
            $e['description_html'] = RichText::toHtml($e['description'] ?? null);
        }

        return ['data' => $data + ['version' => $m->version, 'draft_version' => $m->draft_version, 'conflict' => $m->draft_base !== null && $m->draft_base !== $m->version, 'has_draft' => $m->draft !== null]];
    }

    private function validated(Member $m, array $data): array
    {
        $form = new StoreMemberRequest;
        $rules = $form->rules();
        $rules['slug'] = ['nullable', 'alpha_dash:ascii', 'max:100', Rule::unique('members')->ignore($m)];
        $rules['cv_media_id'] = ['nullable', 'integer', 'min:1'];
        $rules['socials.website'] = ['nullable', 'url:http,https', 'max:255'];
        $rules['skills.*'] = 'array:name,level';
        $rules['skills.*.name'] = ['required', 'string', 'max:50', 'distinct:ignore_case'];
        $rules['experiences.*'] = 'array:period,title,org,description,logo_media_id';
        $rules['experiences.*.logo_media_id'] = ['nullable', 'integer', 'min:1'];
        foreach (['user_id', 'sort_order', 'version', 'draft', 'active'] as $key) {
            $rules[$key] = 'missing';
        }
        $result = Validator::make($data, $rules, $form->messages(), $form->attributes())->validate();
        Profiles::validateMedia($m, $result);

        return $result;
    }

    public function save(Request $request)
    {
        return DB::transaction(function () use ($request) {
            $m = $this->mine();
            Profiles::check($m);
            abort_if($m->draft_base !== null && $m->draft_base !== $m->version && ! $request->boolean('rebase'), 409, 'Profil terbit berubah. Tinjau kembali draf.');
            $input = $request->validate(['profile' => 'required|array'])['profile'];
            // Kolom turunan dari respons show() boleh ikut terkirim, tetapi tidak disimpan.
            if (is_array($input['experiences'] ?? null)) {
                $input['experiences'] = array_map(fn ($row) => is_array($row) ? Arr::except($row, ['logo', 'description_html']) : $row, $input['experiences']);
            }
            $m->draft = $this->validated($m, $input + ($m->draft ?? Profiles::snapshot($m)));
            $m->draft_base = $m->version;
            $m->draft_version++;
            $m->save();

            return ['draft_version' => $m->draft_version];
        });
    }

    public function discard()
    {
        return DB::transaction(function () {
            $m = $this->mine();
            Profiles::check($m);
            $m->draft = $m->draft_base = null;
            $m->draft_version++;
            $m->save();

            return response()->noContent();
        });
    }

    public function publish()
    {
        return DB::transaction(function () {
            $m = $this->mine();
            Profiles::check($m);
            abort_unless($m->draft && $m->draft_base === $m->version, 409, 'Simpan draf terbaru terlebih dahulu.');
            $data = $this->validated($m, $m->draft);
            $m->draft = $m->draft_base = null;
            $m->draft_version++;
            Profiles::apply($m, $data);

            return ['slug' => $m->slug];
        });
    }

    public function history()
    {
        return DB::table('member_revisions')->where('member_id', $this->mine()->id)->latest('id')->get(['id', 'created_at']);
    }

    public function restoreMine(int $id)
    {
        return $this->restore($this->mine(), $id);
    }

    public function restore(Member $member, int $id)
    {
        return DB::transaction(function () use ($member, $id) {
            $m = Member::lockForUpdate()->findOrFail($member->id);
            Profiles::check($m);
            $row = DB::table('member_revisions')->where('member_id', $m->id)->find($id);
            abort_unless($row, 404);
            $data = json_decode($row->profile, true);
            // Berkas yang pernah dipasang admin boleh dipulihkan dari riwayat profil yang sama.
            $m->draft = Profiles::withoutMissingMedia($data);
            $m->draft_base = $m->version;
            $m->draft_version++;
            $m->save();
            $m->record("Revisi $id dipulihkan sebagai draf");

            return response()->noContent();
        });
    }
}
