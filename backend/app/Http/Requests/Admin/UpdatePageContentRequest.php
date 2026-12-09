<?php

namespace App\Http\Requests\Admin;

use App\Support\PageContentRules;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Simpan draf konten satu halaman. Aturannya dipilih dari kunci halaman di URL,
 * jadi /admin/pages/home divalidasi dengan aturan Beranda, dan seterusnya.
 */
class UpdatePageContentRequest extends FormRequest
{
    private const PREFIX = 'content.';

    public function rules(): array
    {
        $key = $this->route('key');
        $rules = ['content' => ['present', 'array:'.implode(',', PageContentRules::sections($key))]];

        foreach (PageContentRules::for($key) as $path => $pathRules) {
            $rules[self::PREFIX.$path] = $pathRules;
        }

        return $rules;
    }

    /**
     * Pesan pendek tanpa nama isian, karena editor menampilkannya tepat di bawah isiannya.
     *
     * @return array<string, string|array<string, string>>
     */
    public function messages(): array
    {
        return [
            'present' => 'Konten wajib dikirim.',
            'required' => 'Wajib diisi.',
            'string' => 'Harus berupa teks.',
            'max' => ['string' => 'Maksimal :max karakter.', 'array' => 'Maksimal :max item.'],
            'integer' => 'Harus berupa angka bulat.',
            'between' => 'Harus di antara :min dan :max.',
            'boolean' => 'Harus ya atau tidak.',
            'array' => 'Isian tidak dikenal.',
            'list' => 'Harus berupa daftar.',
            'distinct' => 'Ada isian ganda.',
            'in' => 'Pilihan tidak dikenal.',
            'exists' => 'Anggota tidak ditemukan.',
            'email' => 'Format email tidak valid.',
            'url' => 'Harus berupa tautan lengkap (https://...).',
            'regex' => 'Isi tautan lengkap (https://...) atau jalur yang diawali /.',
        ];
    }

    /**
     * Galat 422 memakai kunci yang sama dengan skema frontend: "hero.lede",
     * bukan "content.hero.lede", supaya editor langsung menaruhnya di isian yang benar.
     */
    protected function failedValidation(Validator $validator): void
    {
        $errors = collect($validator->errors()->messages())
            ->mapWithKeys(fn (array $messages, string $path) => [
                Str::startsWith($path, self::PREFIX) ? Str::after($path, self::PREFIX) : $path => $messages,
            ]);

        throw ValidationException::withMessages($errors->all());
    }
}
