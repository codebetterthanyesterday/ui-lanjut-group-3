<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreProjectRequest;
use App\Http\Requests\Admin\UpdateProjectRequest;
use App\Http\Resources\ProjectResource;
use App\Models\Project;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * CRUD proyek untuk CMS (di balik auth:sanctum).
 * Mendukung pencarian, filter status/kategori/unggulan, pengurutan, dan paginasi.
 */
class ProjectController extends Controller
{
    /** GET /api/admin/projects */
    public function index(Request $request): AnonymousResourceCollection
    {
        $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::in(Project::STATUSES)],
            'category' => ['nullable', 'string', 'max:60'],
            'featured' => ['nullable', 'boolean'],
            'sort' => ['nullable', Rule::in(['featured', 'newest', 'oldest', 'title', 'title_asc', 'title_desc', 'updated'])],
            'per_page' => ['nullable', 'integer', 'between:1,100'],
        ]);

        $query = Project::query()->with(['category', 'members']);

        if ($request->filled('search')) {
            $term = '%'.addcslashes((string) $request->query('search'), '%_\\').'%';
            $query->where(function ($sub) use ($term) {
                $sub->where('title', 'like', $term)
                    ->orWhere('summary', 'like', $term)
                    ->orWhere('client', 'like', $term)
                    ->orWhere('slug', 'like', $term);
            });
        }

        if ($request->filled('status')) {
            $query->where('status', $request->query('status'));
        }

        if ($request->filled('category')) {
            $slug = Str::slug((string) $request->query('category'));
            $query->whereHas('category', fn ($cat) => $cat->where('slug', $slug));
        }

        if ($request->filled('featured')) {
            $query->where('is_featured', $request->boolean('featured'));
        }

        match ($request->query('sort', 'featured')) {
            'newest' => $query->orderByDesc('year')->orderByDesc('id'),
            'oldest' => $query->orderBy('year')->orderBy('id'),
            'title', 'title_asc' => $query->orderBy('title'),
            'title_desc' => $query->orderByDesc('title'),
            'updated' => $query->orderByDesc('updated_at')->orderByDesc('id'),
            default => $query->ordered(),
        };

        $perPage = $request->integer('per_page', 15);
        $projects = $query->paginate($perPage)->withQueryString();

        return ProjectResource::collection($projects);
    }

    /** POST /api/admin/projects */
    public function store(StoreProjectRequest $request): JsonResponse
    {
        $project = DB::transaction(function () use ($request) {
            $data = $request->safe()->except('members');
            $data['status'] ??= Project::STATUS_DRAFT;
            $data['sort_order'] ??= (int) Project::max('sort_order') + 1;

            $project = Project::create($data);
            $this->syncMembers($project, $request->validated('members'));

            return $project;
        });

        return $this->detail($project)->response()->setStatusCode(Response::HTTP_CREATED);
    }

    /** GET /api/admin/projects/{project} */
    public function show(Project $project): ProjectResource
    {
        return $this->detail($project);
    }

    /** PUT/PATCH /api/admin/projects/{project} */
    public function update(UpdateProjectRequest $request, Project $project): ProjectResource
    {
        DB::transaction(function () use ($request, $project) {
            $project->update($request->safe()->except('members'));

            if ($request->has('members')) {
                $this->syncMembers($project, $request->validated('members'));
            }
        });

        return $this->detail($project);
    }

    /** DELETE /api/admin/projects/{project}: soft delete. */
    public function destroy(Project $project): Response
    {
        $project->delete();

        return response()->noContent();
    }

    /** Sinkronkan anggota proyek lewat pivot project_member dengan kontribusi & urutan. */
    private function syncMembers(Project $project, ?array $members): void
    {
        $pivot = [];
        foreach ($members ?? [] as $i => $member) {
            $pivot[$member['id']] = [
                'contribution' => $member['contribution'] ?? null,
                'sort_order' => $i,
            ];
        }

        $project->members()->sync($pivot);
    }

    private function detail(Project $project): ProjectResource
    {
        return new ProjectResource($project->fresh()->load(['category', 'members']));
    }
}
