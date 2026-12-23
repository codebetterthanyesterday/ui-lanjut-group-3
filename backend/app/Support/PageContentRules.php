<?php

namespace App\Support;

use App\Models\Member;
use Illuminate\Validation\Rule;

/**
 * Aturan isian konten per halaman pengunjung.
 *
 * Setiap halaman terdiri dari beberapa seksi, dan setiap seksi berisi isian.
 * Semua isian boleh kosong (null) karena frontend memakai nilai bawaan dari
 * skema (src/content/<halaman>.js). Seksi atau isian yang tidak terdaftar di
 * sini ditolak, jadi bentuk JSON di database selalu cocok dengan skema frontend.
 */
class PageContentRules
{
    /** Rute yang boleh muncul di navigasi. CMS tidak membuat halaman baru. */
    public const HEADER_ROUTES = ['about', 'team', 'projects', 'contact'];

    public const DOCK_ROUTES = ['home', 'about', 'team', 'projects', 'contact'];

    /** Seksi yang bisa diurutkan dan disembunyikan (E9-14). */
    public const HOME_SECTIONS = ['members', 'stack', 'featured', 'services', 'contact_cta'];

    public const ABOUT_SECTIONS = ['team_photo', 'values', 'steps', 'timeline'];

    public const SHAPES = ['circle', 'square', 'triangle'];

    /** Penanda objek; diganti array:<isian yang boleh> oleh closeObjects(). */
    private const OBJECT = '__object';

    /**
     * Aturan untuk satu halaman, relatif terhadap akar konten (tanpa awalan "content.").
     *
     * @return array<string, mixed>
     */
    public static function for(string $key): array
    {
        return self::closeObjects(match ($key) {
            'global' => self::global(),
            'home' => self::home(),
            'about' => self::about(),
            'team' => self::team(),
            'projects' => self::projects(),
            'member-detail' => self::memberDetail(),
            'project-detail' => self::projectDetail(),
            'contact' => self::contact(),
            'not-found' => self::notFound(),
        });
    }

    /** Nama seksi tingkat atas yang dikenal untuk satu halaman. */
    public static function sections(string $key): array
    {
        return collect(self::for($key))
            ->keys()
            ->reject(fn (string $field) => str_contains($field, '.'))
            ->values()
            ->all();
    }

    private static function global(): array
    {
        return [
            ...self::section('identity', [
                'name' => self::text(40),
                'wordmark' => self::text(12),
                'tagline' => self::text(160),
                'note' => self::text(80),
            ]),
            // contact, social, seo: sama dengan aturan Pengaturan situs Yudi (E2-08).
            ...self::section('contact', [
                'email' => ['nullable', 'email:rfc', 'max:254'],
            ]),
            ...self::section('social', [
                'github' => self::url(),
                'instagram' => self::url(),
                'linkedin' => self::url(),
            ]),
            ...self::section('nav', [
                'admin_label' => self::text(24),
            ]),
            ...self::navList('nav.header', self::HEADER_ROUTES),
            ...self::navList('nav.dock', self::DOCK_ROUTES),
            ...self::section('footer', [
                'explore_title' => self::text(24),
                'contact_title' => self::text(24),
                'team_title' => self::text(24),
                'contact_link' => self::text(40),
                'admin_link' => self::text(40),
                'copyright' => self::text(120),
            ]),
            ...self::seo(),
        ];
    }

    private static function home(): array
    {
        return [
            ...self::section('hero', [
                'title_lead' => self::text(24),
                'title_thin' => self::text(40),
                'title_tail' => self::text(60),
                'lede' => self::text(400),
                'since' => ['nullable', 'integer', 'between:1990,2100'],
                'primary_cta' => self::text(30),
                'secondary_cta' => self::text(30),
            ]),
            ...self::strings('hero.words', 8, 24),
            ...self::strings('hero.cities', 8, 40),
            // Gambar hero opsional (E10-05).
            ...self::image('hero.image'),
            ...self::section('members', [
                'error_title' => self::text(80),
                'empty_title' => self::text(80),
            ]),
            ...self::section('stack', []),
            ...self::strings('stack.items', 24, 40),
            ...self::section('featured', [
                ...self::heading(),
                'note' => self::text(160),
                'cta' => self::text(30),
            ]),
            ...self::section('services', [
                ...self::heading(),
                'subtitle' => self::text(160),
            ]),
            ...self::repeater('services.items', 6, [
                'title' => self::required(60),
                'text' => self::text(240),
            ]),
            ...self::memberSlugs('services.items.*.who'),
            ...self::strings('services.items.*.tags', 6, 30),
            ...self::section('contact_cta', [
                'kicker' => self::text(60),
                ...self::heading(),
                'text' => self::text(200),
                'button' => self::text(30),
            ]),
            ...self::layout(self::HOME_SECTIONS),
            ...self::seo(),
        ];
    }

    private static function about(): array
    {
        return [
            ...self::section('intro', [
                ...self::heading(),
                'manifesto' => self::text(500),
            ]),
            ...self::section('team_photo', [
                'caption' => self::text(120),
            ]),
            ...self::image('team_photo.image'),
            ...self::section('values', [...self::heading()]),
            ...self::repeater('values.items', 6, [
                'title' => self::required(60),
                'text' => self::text(200),
                'shape' => ['nullable', Rule::in(self::SHAPES)],
                'tone' => ['nullable', Rule::in(Member::TONES)],
            ]),
            ...self::section('steps', [
                ...self::heading(),
                'note' => self::text(160),
            ]),
            ...self::repeater('steps.items', 8, [
                'title' => self::required(40),
                'text' => self::text(200),
            ]),
            ...self::section('timeline', [...self::heading()]),
            ...self::repeater('timeline.items', 20, [
                'year' => self::required(10),
                'title' => self::required(60),
                'text' => self::text(200),
            ]),
            ...self::layout(self::ABOUT_SECTIONS),
            ...self::seo(),
        ];
    }

    private static function team(): array
    {
        return [
            ...self::section('intro', [
                ...self::heading(),
                'lede' => self::text(200),
            ]),
            ...self::states(),
            ...self::seo(),
        ];
    }

    private static function projects(): array
    {
        return [
            ...self::section('intro', [
                ...self::heading(),
                'lede' => self::text(200),
            ]),
            ...self::section('filter', [
                'search_placeholder' => self::text(60),
                'all_label' => self::text(24),
                'no_match_title' => self::text(80),
                'no_match_text' => self::text(200),
                'clear_label' => self::text(30),
            ]),
            ...self::states(),
            ...self::seo(),
        ];
    }

    private static function memberDetail(): array
    {
        return [
            ...self::section('labels', [
                'about_tab' => self::text(24),
                'projects_tab' => self::text(24),
                'experiences_tab' => self::text(24),
                'skills' => self::text(40),
                'links' => self::text(40),
                'contact_button' => self::text(40),
                'unavailable' => self::text(60),
            ]),
            ...self::notFoundBlock(),
            ...self::seo(),
        ];
    }

    private static function projectDetail(): array
    {
        return [
            ...self::section('labels', [
                'tech' => self::text(40),
                'team' => self::text(40),
                'no_team' => self::text(80),
                'cta' => self::text(60),
                'related' => self::text(40),
                'all_projects' => self::text(30),
                'gallery' => self::text(40),
            ]),
            ...self::notFoundBlock(),
            ...self::seo(),
        ];
    }

    private static function contact(): array
    {
        // Hanya kata-kata halaman Kontak, tiket, dan Pesan saya (E9-10).
        // Logika form, pilihan kebutuhan, dan validasinya tetap milik E6 (Rizki).
        return [
            ...self::section('intro', [
                ...self::heading(),
                'lede' => self::text(240),
            ]),
            ...self::section('form', [
                'greeting' => self::text(20),
                'name_lead' => self::text(40),
                'name_placeholder' => self::text(30),
                'email_lead' => self::text(60),
                'phone_lead' => self::text(40),
                'need_lead' => self::text(60),
                'body_label' => self::text(40),
                'body_placeholder' => self::text(160),
                'send' => self::text(20),
                'sending' => self::text(20),
                'ring' => self::text(60),
                'cancel' => self::text(20),
                'unavailable' => self::text(160),
            ]),
            ...self::section('flow', []),
            ...self::repeater('flow.items', 4, [
                'title' => self::required(40),
                'text' => self::text(120),
            ]),
            ...self::section('ticket', [
                'title' => self::text(40),
                'lede' => self::text(240),
                'home_button' => self::text(30),
                'again_button' => self::text(30),
                'messages_button' => self::text(30),
                'error_title' => self::text(60),
                'empty_title' => self::text(60),
                'empty_text' => self::text(160),
            ]),
            ...self::section('messages', [
                ...self::heading(),
                'lede' => self::text(240),
                'new_button' => self::text(30),
                'empty_title' => self::text(60),
                'empty_text' => self::text(160),
                'empty_button' => self::text(30),
            ]),
            ...self::seo(),
        ];
    }

    private static function notFound(): array
    {
        return [
            ...self::section('message', [
                'code' => self::text(8),
                'title' => self::text(60),
                'text' => self::text(200),
                'button' => self::text(30),
            ]),
            ...self::seo(),
        ];
    }

    // ---- Penyusun aturan -------------------------------------------------

    /**
     * Ganti penanda OBJECT dengan array:<anak langsung>, dihitung dari semua aturan.
     * Dengan begitu isian yang tidak terdaftar di bawah objek mana pun ditolak.
     */
    private static function closeObjects(array $rules): array
    {
        foreach ($rules as $path => $pathRules) {
            if (! in_array(self::OBJECT, $pathRules, true)) {
                continue;
            }

            $children = collect(array_keys($rules))
                ->filter(fn (string $other) => str_starts_with($other, "{$path}."))
                ->map(fn (string $other) => substr($other, strlen($path) + 1))
                ->reject(fn (string $child) => str_contains($child, '.'))
                ->values();

            $rules[$path] = array_map(
                fn ($rule) => $rule === self::OBJECT ? 'array:'.$children->implode(',') : $rule,
                $pathRules,
            );
        }

        return $rules;
    }

    /** Seksi berisi isian tetap. */
    private static function section(string $name, array $fields): array
    {
        $rules = [$name => ['sometimes', self::OBJECT]];

        foreach ($fields as $field => $fieldRules) {
            $rules["{$name}.{$field}"] = $fieldRules;
        }

        return $rules;
    }

    /** Judul dua baris ala prototype: baris tebal lalu baris tipis. */
    private static function heading(): array
    {
        return [
            'title' => self::text(40),
            'title_thin' => self::text(40),
        ];
    }

    private static function text(int $max): array
    {
        return ['nullable', 'string', "max:{$max}"];
    }

    private static function required(int $max): array
    {
        return ['required', 'string', "max:{$max}"];
    }

    private static function url(): array
    {
        return ['nullable', 'url:http,https', 'max:500'];
    }

    /** Daftar teks pendek, mis. kata berganti di hero atau tag layanan. */
    private static function strings(string $path, int $max, int $length): array
    {
        return [
            $path => ['nullable', 'array', 'list', "max:{$max}"],
            "{$path}.*" => ['required', 'string', "max:{$length}", 'distinct'],
        ];
    }

    /** Daftar objek (RepeaterField di editor). */
    private static function repeater(string $path, int $max, array $fields): array
    {
        $rules = [
            $path => ['nullable', 'array', 'list', "max:{$max}"],
            "{$path}.*" => [self::OBJECT],
        ];

        foreach ($fields as $field => $fieldRules) {
            $rules["{$path}.*.{$field}"] = $fieldRules;
        }

        return $rules;
    }

    /** Slug anggota yang benar-benar ada (pengampu layanan di Beranda). */
    private static function memberSlugs(string $path): array
    {
        return [
            $path => ['nullable', 'array', 'list', 'max:6'],
            "{$path}.*" => ['required', 'string', 'distinct', Rule::exists('members', 'slug')],
        ];
    }

    /** Gambar dengan kontrak {url, alt} yang sama seperti ImageUploader (E4-04). */
    private static function image(string $path): array
    {
        return [
            $path => ['nullable', self::OBJECT],
            // Tautan lengkap atau jalur di folder public, mis. /images/tim.jpg.
            "{$path}.url" => ['nullable', 'string', 'max:500', 'regex:#^(https?://|/(?!/))\S+$#i'],
            "{$path}.alt" => ['nullable', 'string', 'max:200'],
        ];
    }

    /** Menu navigasi: rute tetap, hanya label, urutan, dan tampil yang bisa diubah. */
    private static function navList(string $path, array $routes): array
    {
        return [
            $path => ['nullable', 'array', 'list', 'max:'.count($routes)],
            "{$path}.*" => [self::OBJECT],
            "{$path}.*.route" => ['required', 'distinct', Rule::in($routes)],
            "{$path}.*.label" => self::text(24),
            "{$path}.*.visible" => ['sometimes', 'boolean'],
        ];
    }

    /** Urutan dan seksi tersembunyi. Isi seksi tetap tersimpan saat disembunyikan. */
    private static function layout(array $sections): array
    {
        return [
            'layout' => ['sometimes', self::OBJECT],
            'layout.order' => ['nullable', 'array', 'list'],
            'layout.order.*' => ['required', 'distinct', Rule::in($sections)],
            'layout.hidden' => ['nullable', 'array', 'list'],
            'layout.hidden.*' => ['required', 'distinct', Rule::in($sections)],
        ];
    }

    /** Teks memuat, kosong, dan galat untuk halaman daftar (UiState). */
    private static function states(): array
    {
        return self::section('states', [
            'error_title' => self::text(80),
            'empty_title' => self::text(80),
            'empty_text' => self::text(200),
        ]);
    }

    /** Teks saat slug detail tidak ditemukan atau gagal dimuat. */
    private static function notFoundBlock(): array
    {
        return self::section('not_found', [
            'title' => self::text(60),
            'text' => self::text(200),
            'button' => self::text(30),
            'error_title' => self::text(80),
        ]);
    }

    /** SEO per halaman; batas sama dengan seo Pengaturan situs Yudi. */
    private static function seo(): array
    {
        return [
            ...self::section('seo', [
                'title' => ['nullable', 'string', 'max:120'],
                'description' => ['nullable', 'string', 'max:320'],
            ]),
            // Gambar berbagi / Open Graph (E10-04), kontrak {url, alt} seperti gambar lain.
            ...self::image('seo.image'),
        ];
    }
}
