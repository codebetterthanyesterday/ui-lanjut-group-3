<?php

namespace Tests\Feature;

use App\Models\PageContent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Gambar berbagi / Open Graph di seksi SEO (E10-04). */
class ShareImageContentTest extends TestCase
{
    use RefreshDatabase;

    private array $headers;

    protected function setUp(): void
    {
        parent::setUp();
        $user = User::factory()->create();
        $this->headers = ['Authorization' => 'Bearer '.$user->createToken('cms')->plainTextToken];
    }

    public function test_every_page_accepts_a_seo_image_as_url_and_alt(): void
    {
        foreach (PageContent::KEYS as $key) {
            $this->putJson("/api/admin/pages/{$key}", ['content' => ['seo' => [
                'image' => ['url' => '/storage/media/og.jpg', 'alt' => 'Kartu berbagi'],
            ]]], $this->headers)->assertOk()->assertJsonPath('data.draft.seo.image.alt', 'Kartu berbagi');
        }
    }

    public function test_seo_image_is_validated_like_other_images(): void
    {
        $this->putJson('/api/admin/pages/global', ['content' => ['seo' => [
            'image' => ['url' => 'javascript:alert(1)', 'alt' => str_repeat('a', 201)],
        ]]], $this->headers)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['seo.image.url', 'seo.image.alt']);
    }

    public function test_legacy_site_settings_save_keeps_the_share_image(): void
    {
        PageContent::forKey('global')->fill([
            'published' => ['seo' => [
                'title' => 'Lama',
                'image' => ['url' => '/storage/media/og.jpg', 'alt' => 'Kartu'],
            ]],
            'published_at' => now(),
        ])->save();

        $this->putJson('/api/admin/site-settings', [
            'seo' => ['title' => 'Baru', 'description' => 'Deskripsi baru.'],
        ], $this->headers)->assertOk();

        $seo = PageContent::forKey('global')->published['seo'];
        $this->assertSame('Baru', $seo['title']);
        $this->assertSame(['url' => '/storage/media/og.jpg', 'alt' => 'Kartu'], $seo['image']);
    }
}
