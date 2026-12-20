<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreMemberRequest;
use App\Http\Requests\Admin\UpdateMemberRequest;
use App\Http\Resources\MemberResource;
use App\Models\Member;
use App\Support\MemberProfiles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * CRUD anggota untuk CMS (di balik auth:sanctum).
 */
class MemberController extends Controller
{
    /** GET /api/admin/members */
    public function index(): AnonymousResourceCollection
    {
        return MemberResource::collection(Member::ordered()->with('photo')->withCount('projects')->get());
    }

    /** POST /api/admin/members */
    public function store(StoreMemberRequest $request): JsonResponse
    {
        $member = DB::transaction(function () use ($request) {
            $data = $request->safe()->except('experiences');
            $data['sort_order'] ??= (int) Member::max('sort_order') + 1;

            $member = Member::create($data);
            $this->syncExperiences($member, $request->validated('experiences'));

            return $member;
        });

        return $this->detail($member)->response()->setStatusCode(Response::HTTP_CREATED);
    }

    /** GET /api/admin/members/{member} */
    public function show(Member $member): MemberResource
    {
        return $this->detail($member);
    }

    /** PUT/PATCH /api/admin/members/{member} */
    public function update(UpdateMemberRequest $request, Member $member): MemberResource
    {
        DB::transaction(function () use ($request, $member) {
            $locked = Member::lockForUpdate()->findOrFail($member->id);
            if ($request->has('version') && $locked->version !== $request->integer('version')) {
                abort(409, 'Profil sudah berubah. Muat ulang.');
            }
            MemberProfiles::apply($locked, $request->validated());
        });

        return $this->detail($member);
    }

    /** PATCH /api/admin/members/reorder */
    public function reorder(Request $request): AnonymousResourceCollection
    {
        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['required', 'integer', 'distinct', Rule::exists('members', 'id')->whereNull('deleted_at')],
        ], [
            'ids.required' => 'Daftar urutan anggota wajib diisi.',
            'ids.array' => 'Daftar urutan anggota tidak valid.',
            'ids.min' => 'Minimal satu anggota untuk diurutkan.',
            'ids.*.exists' => 'Anggota tidak ditemukan.',
            'ids.*.distinct' => 'Daftar urutan anggota tidak boleh duplikat.',
        ]);

        DB::transaction(function () use ($validated) {
            foreach ($validated['ids'] as $order => $id) {
                Member::whereKey($id)->update(['sort_order' => $order]);
            }
        });

        return MemberResource::collection(Member::ordered()->with('photo')->withCount('projects')->get());
    }

    /** DELETE /api/admin/members/{member}: soft delete, bisa dipulihkan. */
    public function destroy(Member $member): Response
    {
        DB::transaction(function () use ($member) {
            if ($member->account?->role === 'member') {
                $member->account->tokens()->delete();
            }
            DB::table('member_invitations')->where('member_id', $member->id)->delete();
            $member->delete();
        });

        return response()->noContent();
    }

    /** Pengalaman disimpan ulang sesuai urutan dari RepeaterField. */
    private function syncExperiences(Member $member, ?array $experiences): void
    {
        $member->experiences()->delete();

        foreach ($experiences ?? [] as $i => $experience) {
            $member->experiences()->create([...$experience, 'sort_order' => $i]);
        }
    }

    private function detail(Member $member): MemberResource
    {
        return new MemberResource(
            $member->fresh()->load(['photo', 'experiences.logo', 'projects.category'])->loadCount('projects'),
        );
    }
}
