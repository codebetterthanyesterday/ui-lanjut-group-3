<?php

namespace App\Http\Resources;

use App\Support\RichText;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Bentuk data anggota yang dibaca frontend (pita warna, halaman Tim, profil, CMS).
 */
class MemberResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'cv_url' => $this->cv_media_id ? url('/api/members/'.$this->slug.'/cv') : null,
            ...($request->is('api/admin/*') ? ['version' => $this->version, 'draft_version' => $this->draft_version] : []),
            'name' => $this->name,
            'role' => $this->role,
            'role_key' => $this->role_key,
            'bio' => $this->bio,
            'about' => $this->about,
            // HTML aman untuk tampil (E14-01), hanya di detail seperti pengalaman.
            'about_html' => $this->whenLoaded('experiences', fn () => RichText::toHtml($this->about)),
            'city' => $this->city,
            'email' => $this->email,
            'tone' => $this->tone,
            'available' => $this->is_available,
            'sort_order' => $this->sort_order,
            'skills' => $this->skills ?? [],
            'socials' => (object) ($this->socials ?? []),
            'photo_media_id' => $this->photo_media_id,
            // Foto (E10-02): {id, url, alt, width, height} atau null; frontend memakai avatar inisial.
            'photo' => $this->photo?->toImage($this->name),
            'project_count' => $this->whenCounted('projects'),
            'experiences' => $this->whenLoaded('experiences', fn () => $this->experiences->map(fn ($exp) => [
                'id' => $exp->id,
                'period' => $exp->period,
                'title' => $exp->title,
                'org' => $exp->org,
                'description' => $exp->description,
                'description_html' => RichText::toHtml($exp->description),
                // Logo organisasi (E10-06): {id, url, alt, width, height} atau null.
                'logo' => $exp->logo?->toImage($exp->org),
                ...($request->is('api/admin/*') ? ['logo_media_id' => $exp->logo_media_id] : []),
            ])),
            'projects' => $this->whenLoaded('projects', fn () => $this->projects->map(fn ($project) => [
                'id' => $project->id,
                'slug' => $project->slug,
                'title' => $project->title,
                'summary' => $project->summary,
                'category' => $project->category?->name,
                'category_slug' => $project->category?->slug,
                'category_icon' => $project->category?->icon?->toImage($project->category->name),
                'year' => $project->year,
                'tone' => $project->tone,
                'featured' => $project->pivot->personal_featured || $project->is_featured,
                'cover' => $project->cover?->toImage($project->title),
                'stack' => $project->stack ?? [],
                'contribution' => $project->pivot->contribution,
                ...($project->relationLoaded('members') ? [
                    'members' => $project->members->map(fn ($m) => [
                        'slug' => $m->slug,
                        'name' => $m->name,
                        'role' => $m->role,
                        'tone' => $m->tone,
                        'photo' => $m->photo?->toImage($m->name),
                    ]),
                ] : []),
                // CMS juga melihat proyek draf/arsip milik anggota ini.
                ...($request->is('api/admin/*') ? ['status' => $project->status] : []),
            ])),
        ];
    }
}
