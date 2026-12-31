<?php

namespace App\Http\Resources;

use App\Models\Project;
use App\Support\ProjectWorkflow;
use App\Support\RichText;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Bentuk data proyek yang dibaca frontend (kartu karya, tumpukan unggulan, detail, dan CMS).
 */
class ProjectResource extends JsonResource
{
    private ?string $teamVersion = null;

    /** Hanya untuk detail admin; daftar tidak memerlukannya. */
    public function withTeamVersion(): static
    {
        $this->teamVersion = ProjectWorkflow::teamVersion($this->resource);

        return $this;
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $isAdmin = $request->is('api/admin/*');

        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'title' => $this->title,
            'summary' => $this->summary,
            'body' => $this->body,
            // HTML aman untuk tampil (E14-01), hanya di detail seperti galeri.
            'body_html' => $this->whenLoaded('gallery', fn () => RichText::toHtml($this->body)),
            'category' => $this->category?->name,
            'category_slug' => $this->category?->slug,
            // Ikon kategori (E10-07): {id, url, alt, width, height} atau null.
            'category_icon' => $this->category?->icon?->toImage($this->category->name),
            'year' => $this->year,
            'client' => $this->client,
            'tone' => $this->tone,
            'featured' => $this->is_featured,
            'highlights' => $this->highlights ?? [],
            'stack' => $this->stack ?? [],
            'published_at' => $this->published_at?->toIso8601String(),
            // Sampul (E10-01): {id, url, alt, width, height} atau null; frontend memakai placeholder.
            'cover' => $this->cover?->toImage($this->title),
            // Galeri (E10-03) hanya di detail (publik & admin) supaya daftar tetap ringan.
            'gallery' => $this->whenLoaded('gallery', fn () => $this->gallery->map(fn ($media) => [
                ...$media->toImage($this->title),
                'caption' => $media->pivot->caption,
            ])),
            // SEO dipakai judul tab dan meta tag di halaman detail (frontend: router/title.js).
            $this->mergeWhen($isAdmin || $this->relationLoaded('gallery'), fn () => [
                'seo_title' => $this->seo_title,
                'seo_description' => $this->seo_description,
            ]),
            $this->mergeWhen($isAdmin, fn () => [
                'category_id' => $this->category_id,
                'status' => $this->status,
                'version' => $this->version,
                'team_version' => $this->when($this->teamVersion !== null, $this->teamVersion),
                'draft_version' => $this->draft_version,
                'has_changes' => $this->draft !== null,
                'lead' => $this->whenLoaded('lead', fn () => $this->lead?->only(['id', 'slug', 'name'])),
                'pending_review' => $this->whenLoaded('pendingReview', fn () => $this->pendingReview?->kind),
                'sort_order' => $this->sort_order,
                'cover_media_id' => $this->cover_media_id,
                'created_at' => $this->created_at?->toIso8601String(),
                'updated_at' => $this->updated_at?->toIso8601String(),
            ]),
            'members' => $this->whenLoaded('members', fn () => $this->members->reject(fn ($member) => $member->pivot->status === Project::MEMBER_DECLINED)->map(fn ($member) => [
                ...($isAdmin ? ['id' => $member->id] : []),
                'slug' => $member->slug,
                'name' => $member->name,
                'role' => $member->role,
                'tone' => $member->tone,
                'photo' => $member->photo?->toImage($member->name),
                'contribution' => $member->pivot->contribution,
                ...($isAdmin ? ['status' => $member->pivot->status] : []),
            ])->values()),
        ];
    }
}
