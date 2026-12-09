<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Models\PageContent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class PageContentValidationTest extends TestCase
{
    use RefreshDatabase;

    private array $headers;

    protected function setUp(): void
    {
        parent::setUp();

        $token = User::factory()->create()->createToken('cms')->plainTextToken;
        $this->headers = ['Authorization' => "Bearer {$token}"];
        Member::factory()->create(['slug' => 'fathin']);
    }

    private function saveDraft(string $key, array $content)
    {
        return $this->putJson("/api/admin/pages/{$key}", ['content' => $content], $this->headers);
    }

    /** Contoh konten lengkap per halaman: sekaligus dokumentasi bentuk JSON untuk skema frontend. */
    public static function completePages(): array
    {
        $seo = ['seo' => ['title' => 'Judul tab', 'description' => 'Deskripsi hasil pencarian.']];
        $heading = ['title' => 'Cara', 'title_thin' => 'kerja'];
        $notFound = ['not_found' => [
            'title' => 'Tidak ditemukan',
            'text' => 'Tautannya mungkin salah.',
            'button' => 'Kembali',
            'error_title' => 'Gagal memuat',
        ]];

        return [
            'global' => ['global', [
                'identity' => ['name' => "3's Studio", 'wordmark' => "3's.", 'tagline' => 'Tagline.', 'note' => 'Catatan'],
                'contact' => ['email' => 'halo@example.test'],
                'social' => ['github' => 'https://github.com/x', 'instagram' => null, 'linkedin' => null],
                'nav' => [
                    'admin_label' => 'Masuk',
                    'header' => [
                        ['route' => 'projects', 'label' => 'Karya', 'visible' => true],
                        ['route' => 'about', 'label' => 'Tentang', 'visible' => false],
                    ],
                    'dock' => [['route' => 'home', 'label' => 'Beranda']],
                ],
                'footer' => [
                    'explore_title' => 'Jelajah', 'contact_title' => 'Hubungi', 'team_title' => 'Tim',
                    'contact_link' => 'Form kontak', 'admin_link' => 'Masuk admin', 'copyright' => 'Hak cipta',
                ],
                ...$seo,
            ]],
            'home' => ['home', [
                'hero' => [
                    'title_lead' => 'Kami', 'title_thin' => 'produk digital', 'title_tail' => 'yang enak dipakai.',
                    'lede' => 'Enam mahasiswa.', 'since' => 2024,
                    'primary_cta' => 'Lihat karya', 'secondary_cta' => 'Ngobrol dulu',
                    'words' => ['merancang', 'membangun'], 'cities' => ['Bandung'],
                ],
                'members' => ['error_title' => 'Gagal memuat anggota', 'empty_title' => 'Belum ada anggota'],
                'stack' => ['items' => ['Vue 3', 'Laravel']],
                'featured' => [...$heading, 'note' => 'Dipilih tim.', 'cta' => 'Lihat studi kasus'],
                'services' => [...$heading, 'subtitle' => 'Tiga keahlian.', 'items' => [
                    ['title' => 'Frontend Vue', 'text' => 'Komponen.', 'who' => ['fathin'], 'tags' => ['Vue 3']],
                ]],
                'contact_cta' => ['kicker' => 'Punya ide?', ...$heading, 'text' => 'Ceritakan.', 'button' => 'Mulai'],
                'layout' => ['order' => ['services', 'members'], 'hidden' => ['stack']],
                ...$seo,
            ]],
            'about' => ['about', [
                'intro' => [...$heading, 'manifesto' => 'Kami percaya.'],
                'team_photo' => ['image' => ['url' => '/images/tim.jpg', 'alt' => 'Foto tim'], 'caption' => 'Tim 2026'],
                'values' => [...$heading, 'items' => [
                    ['title' => 'Mulai dari pengguna', 'text' => 'Tujuan jelas.', 'shape' => 'circle', 'tone' => 'sage'],
                ]],
                'steps' => [...$heading, 'note' => 'Empat tahap.', 'items' => [['title' => 'Temukan', 'text' => 'Wawancara.']]],
                'timeline' => [...$heading, 'items' => [['year' => '2024', 'title' => 'Tim terbentuk', 'text' => null]]],
                'layout' => ['order' => ['timeline', 'values'], 'hidden' => []],
                ...$seo,
            ]],
            'team' => ['team', [
                'intro' => [...$heading, 'lede' => 'Setiap orang punya peran.'],
                'states' => ['error_title' => 'Gagal', 'empty_title' => 'Kosong', 'empty_text' => 'Belum ada.'],
                ...$seo,
            ]],
            'projects' => ['projects', [
                'intro' => [...$heading, 'lede' => null],
                'filter' => [
                    'search_placeholder' => 'Cari proyek', 'all_label' => 'Semua', 'no_match_title' => 'Tidak cocok',
                    'no_match_text' => 'Ubah filter.', 'clear_label' => 'Hapus filter',
                ],
                'states' => ['error_title' => 'Gagal', 'empty_title' => 'Kosong', 'empty_text' => 'Belum ada.'],
                ...$seo,
            ]],
            'member-detail' => ['member-detail', [
                'labels' => [
                    'about_tab' => 'Tentang', 'projects_tab' => 'Proyek', 'experiences_tab' => 'Pengalaman',
                    'skills' => 'Keahlian', 'links' => 'Tautan', 'contact_button' => 'Hubungi', 'unavailable' => 'Sibuk',
                ],
                ...$notFound,
                ...$seo,
            ]],
            'project-detail' => ['project-detail', [
                'labels' => [
                    'tech' => 'Teknologi', 'team' => 'Dikerjakan oleh', 'no_team' => 'Belum ada.',
                    'cta' => 'Mau proyek seperti ini?', 'related' => 'Proyek terkait', 'all_projects' => 'Semua karya',
                ],
                ...$notFound,
                ...$seo,
            ]],
            'contact' => ['contact', [
                'intro' => [...$heading, 'lede' => 'Kirim pesan.'],
                'form' => [
                    'greeting' => 'Halo', 'name_lead' => 'nama saya', 'name_placeholder' => 'nama',
                    'email_lead' => 'Balas ke', 'phone_lead' => 'atau WA', 'need_lead' => 'Saya butuh',
                    'body_label' => 'Cerita', 'body_placeholder' => 'Tulis di sini', 'send' => 'Kirim',
                    'sending' => 'Mengirim', 'ring' => 'KIRIM ·', 'cancel' => 'Batal',
                    'unavailable' => '{nama} penuh, pesan ke {tim}.',
                ],
                'flow' => ['items' => [['title' => 'Pesan masuk', 'text' => 'Dapat nomor referensi.']]],
                'ticket' => [
                    'title' => 'Terkirim!', 'lede' => 'Simpan nomornya.', 'home_button' => 'Beranda',
                    'again_button' => 'Kirim lagi', 'messages_button' => 'Pesan saya',
                    'error_title' => 'Nomor salah', 'empty_title' => 'Tiket tidak ada', 'empty_text' => 'Cek nomornya.',
                ],
                'messages' => [
                    ...$heading, 'lede' => 'Tiketmu.', 'new_button' => 'Pesan baru',
                    'empty_title' => 'Kosong', 'empty_text' => 'Belum ada.', 'empty_button' => 'Kirim',
                ],
                ...$seo,
            ]],
            'not-found' => ['not-found', [
                'message' => ['code' => '404', 'title' => 'Halaman tidak ditemukan', 'text' => 'Alamat salah.', 'button' => 'Ke beranda'],
                ...$seo,
            ]],
        ];
    }

    #[DataProvider('completePages')]
    public function test_complete_content_is_accepted_for_every_page(string $key, array $content): void
    {
        $this->saveDraft($key, $content)->assertOk()->assertJsonPath('data.draft', $content);
    }

    public function test_every_page_has_an_example(): void
    {
        $this->assertEqualsCanonicalizing(PageContent::KEYS, array_keys(self::completePages()));
    }

    public function test_partial_content_is_accepted_because_defaults_fill_the_rest(): void
    {
        $this->saveDraft('home', [])->assertOk();
        $this->saveDraft('home', ['hero' => ['lede' => null]])->assertOk();
    }

    public function test_unknown_section_and_field_are_rejected(): void
    {
        $this->saveDraft('home', ['banner' => ['text' => 'x'], 'hero' => ['subtitle' => 'x']])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['content', 'hero']);
    }

    public function test_sections_from_another_page_are_rejected(): void
    {
        $this->saveDraft('team', ['hero' => ['lede' => 'Halo']])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['content']);
    }

    public function test_errors_use_dotted_keys_that_match_the_frontend_schema(): void
    {
        $response = $this->saveDraft('home', [
            'hero' => ['lede' => str_repeat('a', 401), 'since' => 1500],
            'services' => ['items' => [
                ['title' => 'Riset'],
                ['title' => '', 'who' => ['tidak-ada']],
            ]],
        ])->assertUnprocessable();

        $response->assertJsonValidationErrors([
            'hero.lede' => 'Maksimal 400 karakter.',
            'hero.since',
            'services.items.1.title' => 'Wajib diisi.',
            'services.items.1.who.0' => 'Anggota tidak ditemukan.',
        ]);
        $this->assertArrayNotHasKey('content.hero.lede', $response->json('errors'));
    }

    public function test_navigation_only_accepts_existing_routes_once(): void
    {
        $this->saveDraft('global', ['nav' => ['header' => [
            ['route' => 'team'],
            ['route' => 'team'],
            ['route' => 'blog'],
        ]]])->assertUnprocessable()
            ->assertJsonValidationErrors(['nav.header.1.route', 'nav.header.2.route']);
    }

    public function test_layout_only_accepts_known_sections(): void
    {
        $this->saveDraft('about', ['layout' => ['order' => ['values', 'values'], 'hidden' => ['hero']]])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['layout.order.1', 'layout.hidden.0']);
    }

    public function test_image_accepts_full_url_or_public_path_only(): void
    {
        $this->saveDraft('about', ['team_photo' => ['image' => ['url' => 'https://cdn.example.test/tim.jpg', 'alt' => 'Tim']]])
            ->assertOk();

        foreach (['javascript:alert(1)', '//evil.test/a.jpg', 'tim.jpg'] as $url) {
            $this->saveDraft('about', ['team_photo' => ['image' => ['url' => $url]]])
                ->assertUnprocessable()
                ->assertJsonValidationErrors(['team_photo.image.url']);
        }
    }

    public function test_global_contact_and_social_follow_site_settings_rules(): void
    {
        $this->saveDraft('global', [
            'contact' => ['email' => 'alamat-salah'],
            'social' => ['github' => 'ftp://example.test/file'],
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['contact.email', 'social.github']);
    }

    public function test_contact_texts_have_limits_and_flow_steps_need_a_title(): void
    {
        $this->saveDraft('contact', [
            'form' => ['send' => str_repeat('a', 21)],
            'flow' => ['items' => [['text' => 'Tanpa judul']]],
            'messages' => ['empty_title' => str_repeat('a', 61)],
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['form.send', 'flow.items.0.title', 'messages.empty_title']);

        $this->saveDraft('contact', [
            'flow' => ['items' => array_fill(0, 5, ['title' => 'Langkah'])],
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['flow.items']);
    }

    public function test_invalid_draft_leaves_the_saved_draft_intact(): void
    {
        $this->saveDraft('not-found', ['message' => ['title' => 'Hilang']])->assertOk();
        $this->saveDraft('not-found', ['message' => ['title' => str_repeat('a', 61)]])->assertUnprocessable();

        $this->getJson('/api/admin/pages/not-found', $this->headers)
            ->assertJsonPath('data.draft', ['message' => ['title' => 'Hilang']]);
    }
}
