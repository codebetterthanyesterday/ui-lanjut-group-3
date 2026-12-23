<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\MemberResource;
use App\Models\Member;
use App\Models\Project;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/**
 * API publik anggota tim: daftar untuk Beranda/halaman Tim dan profil /team/{slug}.
 */
class MemberController extends Controller
{
    /** GET /api/members */
    public function index(): AnonymousResourceCollection
    {
        $members = Member::ordered()
            ->with('photo')
            ->withCount(['acceptedProjects as projects_count' => fn ($query) => $query->published()->where('project_member.visible', true)])
            ->get();

        return MemberResource::collection($members);
    }

    /**
     * GET /api/members/{slug}
     * Profil lengkap: pengalaman dan karya yang sudah Terbit saja.
     */
    public function show(string $slug): MemberResource
    {
        $member = Member::where('slug', $slug)
            ->with([
                'photo',
                'experiences.logo',
                'projects' => fn ($query) => $query->published()->wherePivot('status', Project::MEMBER_ACCEPTED)->where('project_member.visible', true)->orderByDesc('project_member.personal_featured')->orderBy('project_member.personal_order')->with(['category.icon', 'cover'])->withContributors()->ordered(),
            ])
            ->first();

        abort_if($member === null, 404, 'Anggota tidak ditemukan.');

        return new MemberResource($member);
    }
}
