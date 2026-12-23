<?php

namespace App\Policies;

use App\Models\Project;
use App\Models\User;
use Illuminate\Auth\Access\Response;

/**
 * Akses proyek dari panel anggota. Admin bekerja lewat rute /api/admin dan tidak dibatasi di sini.
 * Orang di luar tim mendapat 404 supaya keberadaan draf tidak bocor.
 */
class ProjectPolicy
{
    /** Ketua, kontributor, dan yang diundang boleh membaca draf. */
    public function view(User $user, Project $project): Response
    {
        return $this->leads($user, $project) || $this->membership($user, $project)
            ? Response::allow()
            : Response::denyAsNotFound('Proyek tidak ditemukan.');
    }

    /** Hanya ketua yang mengelola isi, tim, dan pengajuan. */
    public function manage(User $user, Project $project): Response
    {
        if ($this->leads($user, $project)) {
            return Response::allow();
        }

        return $this->membership($user, $project)
            ? Response::deny('Hanya ketua proyek yang dapat melakukan ini.')
            : Response::denyAsNotFound('Proyek tidak ditemukan.');
    }

    private function leads(User $user, Project $project): bool
    {
        return $user->member && $project->lead_member_id === $user->member->id;
    }

    private function membership(User $user, Project $project): bool
    {
        return $user->member && $project->members()
            ->whereKey($user->member->id)
            ->wherePivot('status', '!=', Project::MEMBER_DECLINED)
            ->exists();
    }
}
