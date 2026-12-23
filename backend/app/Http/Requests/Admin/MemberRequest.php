<?php

namespace App\Http\Requests\Admin;

use App\Models\Member;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Aturan bersama untuk menyimpan anggota dari CMS.
 * StoreMemberRequest: kolom wajib harus ada. UpdateMemberRequest: boleh sebagian (PATCH).
 */
abstract class MemberRequest extends FormRequest
{
    /** true untuk ubah sebagian: kolom yang tidak dikirim tidak divalidasi. */
    abstract protected function partial(): bool;

    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $required = $this->partial() ? ['sometimes', 'required'] : ['required'];
        $member = $this->route('member');

        return [
            'name' => [...$required, 'string', 'max:100'],
            'slug' => ['nullable', 'alpha_dash:ascii', 'max:100', Rule::unique('members', 'slug')->ignore($member)],
            'role' => [...$required, 'string', 'max:100'],
            'role_key' => [...$required, Rule::in(Member::ROLE_KEYS)],
            'tone' => [...$required, Rule::in(Member::TONES)],
            'bio' => ['nullable', 'string', 'max:255'],
            'about' => ['nullable', 'string', 'max:5000'],
            'city' => ['nullable', 'string', 'max:100'],
            'email' => ['nullable', 'email', 'max:255'],
            'is_available' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'photo_media_id' => ['nullable', 'integer', 'exists:media,id,deleted_at,NULL'],

            'skills' => ['nullable', 'array', 'max:20'],
            'skills.*.name' => ['required', 'string', 'max:50'],
            'skills.*.level' => ['required', 'integer', 'between:0,100'],

            'socials' => ['nullable', 'array:github,linkedin,instagram,website'],
            'socials.github' => ['nullable', 'string', 'max:100'],
            'socials.linkedin' => ['nullable', 'string', 'max:255'],
            'socials.instagram' => ['nullable', 'string', 'max:100'],
            'socials.website' => ['nullable', 'url', 'max:255'],

            'experiences' => ['nullable', 'array', 'max:20'],
            'experiences.*.period' => ['required', 'string', 'max:40'],
            'experiences.*.title' => ['required', 'string', 'max:255'],
            'experiences.*.org' => ['required', 'string', 'max:255'],
            'experiences.*.description' => ['nullable', 'string', 'max:2000'],
            'experiences.*.logo_media_id' => ['nullable', 'integer', 'exists:media,id,deleted_at,NULL'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'required' => ':Attribute wajib diisi.',
            'string' => ':Attribute harus berupa teks.',
            'max' => ':Attribute melebihi batas (maksimal :max).',
            'min' => ':Attribute minimal :min.',
            'between' => ':Attribute harus di antara :min dan :max.',
            'integer' => ':Attribute harus berupa angka bulat.',
            'boolean' => ':Attribute harus ya atau tidak.',
            'array' => ':Attribute tidak valid.',
            'in' => ':Attribute tidak dikenal.',
            'email' => 'Format :attribute tidak valid.',
            'url' => ':Attribute harus berupa tautan lengkap (https://...).',
            'unique' => ':Attribute sudah dipakai anggota lain.',
            'alpha_dash' => ':Attribute hanya boleh huruf, angka, tanda hubung, dan garis bawah.',
            'exists' => ':Attribute tidak ditemukan.',
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'name' => 'nama',
            'slug' => 'slug',
            'role' => 'peran',
            'role_key' => 'kelompok peran',
            'tone' => 'warna pita',
            'bio' => 'bio singkat',
            'about' => 'tentang',
            'city' => 'kota',
            'email' => 'email',
            'is_available' => 'status tersedia',
            'sort_order' => 'urutan',
            'photo_media_id' => 'foto',
            'skills' => 'skill',
            'skills.*.name' => 'nama skill',
            'skills.*.level' => 'level skill',
            'socials' => 'tautan sosial',
            'socials.website' => 'situs web',
            'experiences' => 'pengalaman',
            'experiences.*.period' => 'periode',
            'experiences.*.title' => 'jabatan',
            'experiences.*.org' => 'organisasi',
            'experiences.*.description' => 'deskripsi pengalaman',
            'experiences.*.logo_media_id' => 'logo organisasi',
        ];
    }
}
