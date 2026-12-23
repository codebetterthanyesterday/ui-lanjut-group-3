<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Ubah profil admin yang sedang masuk (E10-08): nama dan/atau avatar.
 * Kolom yang tidak dikirim tidak berubah; avatar_media_id null = lepas avatar.
 */
class UpdateProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'required', 'string', 'max:100'],
            'avatar_media_id' => ['sometimes', 'nullable', 'integer', 'exists:media,id,deleted_at,NULL'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'Nama wajib diisi.',
            'name.string' => 'Nama harus berupa teks.',
            'name.max' => 'Nama maksimal 100 karakter.',
            'avatar_media_id.integer' => 'Avatar tidak valid.',
            'avatar_media_id.exists' => 'Avatar tidak ditemukan.',
        ];
    }
}
