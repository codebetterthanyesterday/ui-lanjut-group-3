<?php

namespace App\Http\Resources;

use App\Models\PageContent;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Bentuk konten halaman untuk CMS: draf, versi terbit, jadwal terbit, dan siapa yang terakhir mengubah.
 *
 * @mixin PageContent
 */
class PageContentResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'key' => $this->key,
            'draft' => $this->draft === null ? null : (object) $this->draft,
            'published' => (object) ($this->published ?? []),
            'has_draft' => $this->hasDraft(),
            'published_at' => $this->published_at?->toIso8601String(),
            'scheduled_at' => $this->scheduled_at?->toIso8601String(),
            'scheduled_by' => $this->scheduler?->name,
            'updated_at' => $this->updated_at?->toIso8601String(),
            'updated_by' => $this->editor?->name,
        ];
    }
}
