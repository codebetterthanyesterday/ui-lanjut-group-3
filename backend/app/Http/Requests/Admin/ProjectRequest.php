<?php

namespace App\Http\Requests\Admin;

use App\Models\Project;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Aturan bersama untuk menyimpan proyek dari CMS.
 * StoreProjectRequest: kolom wajib harus ada. UpdateProjectRequest: boleh sebagian (PATCH).
 */
abstract class ProjectRequest extends FormRequest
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
        $project = $this->route('project');

        return [
            'title' => [...$required, 'string', 'max:150'],
            'slug' => [
                'nullable',
                'alpha_dash:ascii',
                'max:150',
                Rule::unique('projects', 'slug')->ignore($project),
            ],
            'summary' => ['nullable', 'string', 'max:500'],
            'body' => ['nullable', 'string', 'max:20000'],
            'category_id' => ['nullable', 'integer', 'exists:categories,id'],
            'year' => ['nullable', 'integer', 'between:2000,2100'],
            'client' => ['nullable', 'string', 'max:150'],
            'status' => ['sometimes', 'required', Rule::in(Project::STATUSES)],
            'is_featured' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'tone' => [...$required, Rule::in(Project::TONES)],
            'cover_media_id' => ['nullable', 'integer', 'exists:media,id,deleted_at,NULL'],

            'highlights' => ['nullable', 'array', 'max:20'],
            'highlights.*' => ['required', 'string', 'max:255'],

            'stack' => ['nullable', 'array', 'max:20'],
            'stack.*' => ['required', 'string', 'max:50'],

            'seo_title' => ['nullable', 'string', 'max:150'],
            'seo_description' => ['nullable', 'string', 'max:320'],

            // Ketua proyek; null mengembalikan pengelolaan ke admin.
            'lead_member_id' => ['nullable', 'integer', Rule::exists('members', 'id')->whereNull('deleted_at')],
            'version' => ['sometimes', 'integer'],
            'team_version' => ['sometimes', 'nullable', 'string'],

            'members' => ['nullable', 'array', 'max:30'],
            'members.*.id' => ['required', 'integer', 'distinct', 'exists:members,id'],
            'members.*.contribution' => ['nullable', 'string', 'max:100'],

            // Galeri (E10-03): urutan = urutan array.
            'gallery' => ['nullable', 'array', 'max:20'],
            'gallery.*.media_id' => ['required', 'integer', 'distinct', 'exists:media,id,deleted_at,NULL'],
            'gallery.*.caption' => ['nullable', 'string', 'max:160'],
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
            'exists' => ':Attribute tidak ditemukan.',
            'distinct' => ':Attribute tidak boleh duplikat.',
            'unique' => ':Attribute sudah dipakai proyek lain.',
            'alpha_dash' => ':Attribute hanya boleh huruf, angka, tanda hubung, dan garis bawah.',
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'title' => 'judul',
            'slug' => 'slug',
            'summary' => 'ringkasan',
            'body' => 'cerita proyek',
            'category_id' => 'kategori',
            'year' => 'tahun',
            'client' => 'klien',
            'status' => 'status',
            'is_featured' => 'status unggulan',
            'sort_order' => 'urutan',
            'tone' => 'warna kartu',
            'cover_media_id' => 'sampul',
            'highlights' => 'poin unggulan',
            'highlights.*' => 'poin unggulan',
            'stack' => 'teknologi',
            'stack.*' => 'nama teknologi',
            'seo_title' => 'judul SEO',
            'seo_description' => 'deskripsi SEO',
            'lead_member_id' => 'ketua proyek',
            'members' => 'anggota tim',
            'members.*.id' => 'anggota',
            'members.*.contribution' => 'kontribusi anggota',
            'gallery' => 'galeri',
            'gallery.*.media_id' => 'gambar galeri',
            'gallery.*.caption' => 'keterangan gambar',
        ];
    }
}
