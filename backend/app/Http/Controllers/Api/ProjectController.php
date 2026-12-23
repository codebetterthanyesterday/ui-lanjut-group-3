<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProjectResource;
use App\Models\Project;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Str;

/**
 * API publik katalog karya. Hanya proyek berstatus Terbit yang keluar dari sini,
 * jadi draf dan arsip tidak pernah bocor ke halaman publik.
 */
class ProjectController extends Controller
{
    /**
     * GET /api/projects?category=web-app&featured=1
     * category menerima slug atau nama kategori (mis. "UI/UX").
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $request->validate([
            'category' => ['nullable', 'string', 'max:60'],
            'featured' => ['nullable', 'boolean'],
        ]);

        $projects = Project::published()
            ->with(['category.icon', 'cover'])->withContributors()
            ->when($request->filled('category'), fn ($query) => $query->whereHas(
                'category',
                fn ($category) => $category->where('slug', Str::slug($request->query('category'))),
            ))
            ->when($request->boolean('featured'), fn ($query) => $query->where('is_featured', true))
            ->ordered()
            ->get();

        return ProjectResource::collection($projects)->additional([
            'meta' => ['total' => $projects->count()],
        ]);
    }

    /**
     * GET /api/projects/{slug}
     * 404 bila slug tidak ada, masih draf, diarsipkan, atau sudah dihapus.
     */
    public function show(string $slug): ProjectResource
    {
        $project = Project::published()
            ->with(['category.icon', 'cover', 'gallery'])->withContributors()
            ->where('slug', $slug)
            ->first();

        abort_if($project === null, 404, 'Proyek tidak ditemukan.');

        return new ProjectResource($project);
    }
}
