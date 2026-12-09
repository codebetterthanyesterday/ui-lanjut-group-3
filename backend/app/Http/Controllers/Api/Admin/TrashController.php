<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Member;
use App\Models\Message;
use App\Models\Project;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

/**
 * Tempat sampah terpadu untuk item yang dihapus sementara (SoftDeletes):
 * proyek, anggota, dan pesan.
 */
class TrashController extends Controller
{
    /** GET /api/admin/trash */
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'type' => ['nullable', Rule::in(['project', 'member', 'message'])],
        ]);

        $filterType = $request->query('type');
        $items = collect();

        if (! $filterType || $filterType === 'message') {
            $items = $items->concat(
                Message::onlyTrashed()->latest('deleted_at')->get()->map(fn (Message $m) => [
                    'id' => $m->id,
                    'type' => 'message',
                    'type_label' => 'Pesan',
                    'title' => $m->name,
                    'subtitle' => "{$m->reference} · {$m->need}",
                    'deleted_at' => $m->deleted_at?->toIso8601String(),
                ]),
            );
        }

        if (! $filterType || $filterType === 'project') {
            $items = $items->concat(
                Project::onlyTrashed()->with('category')->latest('deleted_at')->get()->map(fn (Project $p) => [
                    'id' => $p->id,
                    'type' => 'project',
                    'type_label' => 'Proyek',
                    'title' => $p->title,
                    'subtitle' => trim(($p->category?->name ?? 'Proyek')." · {$p->year}"),
                    'deleted_at' => $p->deleted_at?->toIso8601String(),
                ]),
            );
        }

        if (! $filterType || $filterType === 'member') {
            $items = $items->concat(
                Member::onlyTrashed()->latest('deleted_at')->get()->map(fn (Member $m) => [
                    'id' => $m->id,
                    'type' => 'member',
                    'type_label' => 'Anggota',
                    'title' => $m->name,
                    'subtitle' => $m->role,
                    'deleted_at' => $m->deleted_at?->toIso8601String(),
                ]),
            );
        }

        $sorted = $items->sortByDesc('deleted_at')->values();

        return response()->json([
            'data' => $sorted,
            'counts' => [
                'all' => Message::onlyTrashed()->count() + Project::onlyTrashed()->count() + Member::onlyTrashed()->count(),
                'message' => Message::onlyTrashed()->count(),
                'project' => Project::onlyTrashed()->count(),
                'member' => Member::onlyTrashed()->count(),
            ],
        ]);
    }

    /** POST /api/admin/trash/{type}/{id}/restore */
    public function restore(string $type, int $id): JsonResponse
    {
        $model = $this->findTrashed($type, $id);
        $model->restore();

        return response()->json([
            'message' => 'Data berhasil dipulihkan.',
            'data' => [
                'id' => $model->id,
                'type' => $type,
            ],
        ]);
    }

    /** DELETE /api/admin/trash/{type}/{id} */
    public function destroy(string $type, int $id): Response
    {
        $model = $this->findTrashed($type, $id);
        $model->forceDelete();

        return response()->noContent();
    }

    private function findTrashed(string $type, int $id): Message|Project|Member
    {
        return match ($type) {
            'message' => Message::onlyTrashed()->findOrFail($id),
            'project' => Project::onlyTrashed()->findOrFail($id),
            'member' => Member::onlyTrashed()->findOrFail($id),
        };
    }
}
