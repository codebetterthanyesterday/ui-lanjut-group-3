<?php

namespace App\Http\Resources;

use App\Models\Category;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Kategori proyek untuk CMS (E10-07): nama, slug, urutan, ikon, dan jumlah proyek.
 *
 * @mixin Category
 */
class CategoryResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'sort_order' => $this->sort_order,
            'icon_media_id' => $this->icon_media_id,
            'icon' => $this->icon?->toImage($this->name),
            'project_count' => $this->whenCounted('projects'),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
