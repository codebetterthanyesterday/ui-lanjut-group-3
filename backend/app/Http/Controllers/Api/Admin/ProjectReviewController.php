<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Media;
use App\Models\Project;
use App\Models\ProjectReview;
use App\Support\ProjectWorkflow as Workflow;
use App\Support\RichText;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

/** Antrean tinjauan proyek dari para ketua. */
class ProjectReviewController extends Controller
{
    /** GET /api/admin/project-reviews: pengajuan yang menunggu, terlama dulu. */
    public function index(): JsonResponse
    {
        $reviews = ProjectReview::where('status', ProjectReview::STATUS_PENDING)
            ->whereHas('project')
            ->with(['project.lead', 'project.gallery'])
            ->oldest('id')
            ->get();

        return response()->json([
            'data' => $reviews->map(function (ProjectReview $review) {
                $project = $review->project;
                $live = Workflow::snapshot($project);
                $changes = Workflow::changes($project);
                $before = array_intersect_key($live, $changes);
                // Proyek terbit cukup kolom yang berubah; selain itu seluruh isinya perlu dibaca.
                $content = $project->status === Project::STATUS_PUBLISHED ? $changes : Workflow::working($project);
                $sides = [$before, $content];
                $mediaIds = array_merge(...array_map(fn ($c) => [$c['cover_media_id'] ?? null, ...array_column($c['gallery'] ?? [], 'media_id')], $sides));

                return [
                    'id' => $review->id,
                    'kind' => $review->kind,
                    'submitted_at' => $review->created_at?->toIso8601String(),
                    'project' => $project->only(['id', 'slug', 'title', 'status', 'version', 'draft_version']),
                    'lead' => $project->lead?->only(['id', 'slug', 'name']),
                    'conflict' => $project->draft_base !== null && $project->draft_base !== $project->version,
                    // Hanya kolom yang berbeda dari versi terbit; kosong untuk terbit pertama.
                    'before' => (object) RichText::append($before, 'body'),
                    'changes' => (object) $changes,
                    'content' => (object) RichText::append($content, 'body'),
                    'images' => (object) Media::findMany(array_filter($mediaIds))->mapWithKeys(fn (Media $m) => [$m->id => $m->toImage($project->title)])->all(),
                    'categories' => (object) Category::findMany(array_filter(array_column($sides, 'category_id')))->pluck('name', 'id')->all(),
                ];
            }),
            'meta' => ['total' => $reviews->count()],
        ]);
    }

    /** POST /api/admin/projects/{project}/review */
    public function decide(Request $request, int $project): Response
    {
        $data = $request->validate([
            'action' => 'required|in:approve,return',
            'note' => 'required_if:action,return|nullable|string|max:2000',
            'version' => 'required|integer',
            'draft_version' => 'required|integer',
            'rebase' => 'boolean',
        ], ['note.required_if' => 'Catatan wajib diisi saat mengembalikan proyek.']);

        DB::transaction(function () use ($request, $project, $data) {
            $model = Workflow::find($project);
            $review = $model->pendingReview()->first();
            abort_unless($review, 409, 'Tidak ada pengajuan yang menunggu.');
            Workflow::check($model, $data);
            $approve = $data['action'] === 'approve';
            $approve
                ? Workflow::approve($model, $review, $request->boolean('rebase'))
                : $review->close(ProjectReview::STATUS_RETURNED, $data['note']);
            $model->lead?->record("Proyek \"{$model->title}\" ".($approve ? 'disetujui' : 'dikembalikan'));
        });

        return response()->noContent();
    }
}
