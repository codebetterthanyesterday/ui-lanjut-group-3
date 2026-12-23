<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreProjectRequest;
use App\Http\Requests\Admin\UpdateProjectRequest;
use App\Http\Resources\ProjectResource;
use App\Models\Member;
use App\Models\Project;
use App\Support\ProjectWorkflow;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * CRUD proyek untuk CMS (di balik auth:sanctum).
 * Mendukung pencarian, filter status/kategori/unggulan, pengurutan, dan paginasi.
 */
class ProjectController extends Controller
{
    private const RELATIONS = ['category.icon', 'members.photo', 'cover', 'lead', 'pendingReview'];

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

        $query = Project::query()->with(self::RELATIONS);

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
            $data = $request->safe()->except(['members', 'gallery', 'lead_member_id', 'version', 'team_version']);
            $data['status'] ??= Project::STATUS_DRAFT;
            $data['sort_order'] ??= (int) Project::max('sort_order') + 1;

            $project = Project::create($data);
            $this->syncMembers($project, $request->validated('members'));
            ProjectWorkflow::syncGallery($project, $request->validated('gallery'));
            if ($lead = $request->validated('lead_member_id')) {
                ProjectWorkflow::appoint($project, $lead);
            }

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
            $project = ProjectWorkflow::find($project->id);
            // Klien lama yang tidak mengirim versi tidak mendapat pemeriksaan bentrok.
            abort_if($request->filled('version') && $request->integer('version') !== $project->version, 409, 'Proyek berubah. Muat ulang sebelum menyimpan.');

            abort_if($request->filled('team_version') && $request->validated('team_version') !== ProjectWorkflow::teamVersion($project), 409, 'Tim proyek berubah. Muat ulang sebelum menyimpan.');

            ProjectWorkflow::change($project, function () use ($request, $project) {
                $project->update($request->safe()->except(['members', 'gallery', 'lead_member_id', 'version', 'team_version']));
                if ($request->has('gallery')) {
                    ProjectWorkflow::syncGallery($project, $request->validated('gallery'));
                }
            });
            $lead = $request->filled('lead_member_id') ? $request->integer('lead_member_id') : null;
            if ($request->has('lead_member_id') && $project->lead_member_id !== $lead) {
                ProjectWorkflow::appoint($project, $lead);
            }
            if ($request->has('members')) {
                $this->syncMembers($project, $request->validated('members'));
            }
            ProjectWorkflow::settle($project);
        });

        return $this->detail($project);
    }

    /** PATCH /api/admin/projects/reorder */
    public function reorder(Request $request): AnonymousResourceCollection
    {
        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['required', 'integer', 'distinct', Rule::exists('projects', 'id')->whereNull('deleted_at')],
        ], [
            'ids.required' => 'Daftar urutan proyek wajib diisi.',
            'ids.array' => 'Daftar urutan proyek tidak valid.',
            'ids.min' => 'Minimal satu proyek untuk diurutkan.',
            'ids.*.exists' => 'Proyek tidak ditemukan.',
            'ids.*.distinct' => 'Daftar urutan proyek tidak boleh duplikat.',
        ]);

        DB::transaction(function () use ($validated) {
            foreach ($validated['ids'] as $order => $id) {
                Project::whereKey($id)->update(['sort_order' => $order]);
            }
        });

        $projects = Project::query()
            ->with(self::RELATIONS)
            ->whereIn('id', $validated['ids'])
            ->ordered()
            ->get();

        return ProjectResource::collection($projects);
    }

    /** DELETE /api/admin/projects/{project}: soft delete. */
    public function destroy(Project $project): Response
    {
        $project->delete();

        return response()->noContent();
    }

    /**
     * Sinkronkan anggota proyek lewat pivot project_member dengan kontribusi & urutan.
     * Anggota baru yang punya akun harus menerima undangan dulu. Jawaban yang sudah ada dipertahankan.
     */
    private function syncMembers(Project $project, ?array $members): void
    {
        $current = $project->members()->get()->pluck('pivot.status', 'id');
        $accounts = Member::whereKey(array_column($members ?? [], 'id'))->pluck('user_id', 'id');
        $pivot = [];
        foreach ($members ?? [] as $i => $member) {
            $pivot[$member['id']] = [
                'contribution' => $member['contribution'] ?? null,
                'sort_order' => $i,
                'status' => match (true) {
                    in_array($current->get($member['id']), [Project::MEMBER_ACCEPTED, Project::MEMBER_INVITED], true) => $current[$member['id']],
                    $accounts[$member['id']] === null, $accounts[$member['id']] === auth()->id() => Project::MEMBER_ACCEPTED,
                    default => Project::MEMBER_INVITED,
                },
            ];
        }
        // Yang menolak tidak tampil di editor admin, tetapi ketua masih perlu melihat jawabannya.
        foreach ($current->diffKeys($pivot)->filter(fn ($status) => $status === Project::MEMBER_DECLINED) as $id => $status) {
            $pivot[$id] = ['status' => $status];
        }

        if ($project->lead_member_id && $project->lead && ! isset($pivot[$project->lead_member_id])) {
            throw ValidationException::withMessages(['members' => 'Ketua proyek harus tetap ada di tim. Ganti ketuanya lebih dulu.']);
        }

        $project->members()->sync($pivot);
        if ($project->next_lead_member_id && ! isset($pivot[$project->next_lead_member_id])) {
            $project->next_lead_member_id = null;
            $project->save();
        }
    }

    private function detail(Project $project): ProjectResource
    {
        return (new ProjectResource($project->fresh()->load([...self::RELATIONS, 'gallery'])))
            ->withTeamVersion();
    }
}
