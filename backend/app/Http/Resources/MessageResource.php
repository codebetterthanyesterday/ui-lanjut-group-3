<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Bentuk JSON pesan kontak untuk tiket publik, halaman "Pesan saya", dan kotak pesan admin.
 * Data pribadi pengirim hanya dikirim ke admin, karena tiket publik bisa dibuka tanpa login.
 */
class MessageResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'reference' => $this->reference,
            'to_member_id' => $this->to_member_id,
            'to_member' => $this->whenLoaded('toMember', fn () => $this->toMember ? [
                'id' => $this->toMember->id,
                'slug' => $this->toMember->slug,
                'name' => $this->toMember->name,
                'role' => $this->toMember->role,
                'tone' => $this->toMember->tone,
                'deleted' => $this->toMember->trashed(),
            ] : null),
            $this->mergeWhen($request->is('api/admin/*'), fn () => [
                'name' => $this->name,
                'email' => $this->email,
                'phone' => $this->phone,
            ]),
            'need' => $this->need,
            'body' => $this->body,
            'status' => $this->status,
            'reply' => $this->reply,
            'read_at' => $this->read_at?->toIso8601String(),
            'replied_at' => $this->replied_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
