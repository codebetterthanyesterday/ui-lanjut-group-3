<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class StoreMediaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            'file' => ['required', 'file', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'alt_text' => ['nullable', 'string', 'max:255'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'file.required' => 'Berkas gambar wajib dipilih.',
            'file.file' => 'Berkas tidak valid.',
            'file.mimes' => 'Format gambar harus JPG, PNG, atau WebP.',
            'file.max' => 'Ukuran gambar maksimal 2 MB.',
            'alt_text.max' => 'Teks alternatif maksimal 255 karakter.',
        ];
    }
}
