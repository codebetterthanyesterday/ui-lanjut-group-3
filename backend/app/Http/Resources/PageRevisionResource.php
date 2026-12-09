<?php

namespace App\Http\Resources;

use App\Models\PageRevision;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin PageRevision */
class PageRevisionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'page_key' => $this->page_key,
            'content' => (object) ($this->content ?? []),
            'published_at' => $this->created_at?->toIso8601String(),
            'published_by' => $this->publisher?->name,
        ];
    }
}
