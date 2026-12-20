<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id, 'role' => $this->role, 'member_id' => $this->member?->id,
            'name' => $this->name,
            'email' => $this->email,
            // Avatar (E10-08): {id, url, alt, width, height} atau null; frontend memakai inisial nama.
            'avatar_media_id' => $this->avatar_media_id,
            'avatar' => $this->avatar?->toImage($this->name),
        ];
    }
}
