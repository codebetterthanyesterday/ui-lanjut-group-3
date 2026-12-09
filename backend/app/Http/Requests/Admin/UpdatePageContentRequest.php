<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Simpan draf konten halaman. Aturan per isian ditambahkan di E9-02 (validasi per halaman).
 */
class UpdatePageContentRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'content' => ['present', 'array'],
        ];
    }
}
