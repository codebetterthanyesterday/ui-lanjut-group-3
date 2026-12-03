<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Bentuk data proyek yang dibaca frontend (kartu karya, tumpukan unggulan, detail).
 */
class ProjectResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'title' => $this->title,
            'summary' => $this->summary,
            'body' => $this->body,
            'category' => $this->category?->name,
            'category_slug' => $this->category?->slug,
            'year' => $this->year,
            'client' => $this->client,
            'tone' => $this->tone,
            'featured' => $this->is_featured,
            'highlights' => $this->highlights ?? [],
            'stack' => $this->stack ?? [],
            'published_at' => $this->published_at?->toIso8601String(),
            'members' => $this->whenLoaded('members', fn () => $this->members->map(fn ($member) => [
                'slug' => $member->slug,
                'name' => $member->name,
                'role' => $member->role,
                'tone' => $member->tone,
                'contribution' => $member->pivot->contribution,
            ])),
        ];
    }
}
