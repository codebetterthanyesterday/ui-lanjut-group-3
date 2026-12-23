<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Buat/ubah kategori proyek (E10-07). Slug dibuat otomatis dari nama (HasSlug).
 */
class CategoryRequest extends FormRequest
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
        $category = $this->route('category');
        $required = $this->isMethod('POST') ? ['required'] : ['sometimes', 'required'];

        return [
            'name' => [...$required, 'string', 'max:60', Rule::unique('categories', 'name')->ignore($category)],
            'icon_media_id' => ['nullable', 'integer', 'exists:media,id,deleted_at,NULL'],
            'sort_order' => ['sometimes', 'integer', 'min:0', 'max:65535'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'Nama kategori wajib diisi.',
            'name.string' => 'Nama kategori harus berupa teks.',
            'name.max' => 'Nama kategori maksimal 60 karakter.',
            'name.unique' => 'Nama kategori sudah dipakai.',
            'icon_media_id.integer' => 'Ikon tidak valid.',
            'icon_media_id.exists' => 'Ikon tidak ditemukan.',
            'sort_order.integer' => 'Urutan harus berupa angka bulat.',
            'sort_order.min' => 'Urutan minimal 0.',
            'sort_order.max' => 'Urutan terlalu besar.',
        ];
    }
}
