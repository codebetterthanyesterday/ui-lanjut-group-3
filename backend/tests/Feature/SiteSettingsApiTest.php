<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SiteSettingsApiTest extends TestCase
{
    use RefreshDatabase;

    private function adminHeaders(): array
    {
        $token = User::factory()->create()->createToken('cms')->plainTextToken;

        return ['Authorization' => "Bearer {$token}"];
    }

    public function test_public_settings_are_available_before_the_first_update(): void
    {
        $response = $this->getJson('/api/site-settings')->assertOk();

        $this->assertSame('{"data":{}}', $response->getContent());
    }

    public function test_update_requires_an_admin_session(): void
    {
        $this->putJson('/api/admin/site-settings', ['hero' => ['lede' => 'Halo']])
            ->assertUnauthorized();

        $this->assertDatabaseCount('page_contents', 0);
    }

    public function test_admin_can_replace_settings_and_public_can_read_them(): void
    {
        $headers = $this->adminHeaders();
        $settings = [
            'hero' => ['lede' => 'Kenali karya kami.'],
            'about' => ['manifesto' => 'Kami merancang bersama pengguna.'],
            'contact' => ['email' => 'halo@example.test'],
            'social' => ['github' => 'https://github.com/example'],
            'seo' => ['title' => 'Portofolio tim', 'description' => 'Karya pilihan kami.'],
        ];

        $this->putJson('/api/admin/site-settings', $settings, $headers)
            ->assertOk()
            ->assertExactJson(['data' => $settings]);

        $this->getJson('/api/site-settings')->assertExactJson(['data' => $settings]);

        $replacement = ['hero' => ['lede' => null]];
        $this->putJson('/api/admin/site-settings', $replacement, $headers)->assertOk();
        $this->getJson('/api/site-settings')->assertExactJson(['data' => $replacement]);
        $this->assertDatabaseCount('page_contents', 3);
    }

    public function test_invalid_update_leaves_saved_values_intact(): void
    {
        $headers = $this->adminHeaders();
        $saved = ['hero' => ['lede' => 'Halo']];
        $this->putJson('/api/admin/site-settings', $saved, $headers)->assertOk();

        $this->putJson('/api/admin/site-settings', [
            'hero' => ['lede' => str_repeat('a', 401)],
            'contact' => ['email' => 'alamat-salah'],
            'social' => ['github' => 'ftp://example.test/file'],
            'seo' => ['token' => 'tidak boleh disimpan'],
        ], $headers)->assertUnprocessable()
            ->assertJsonValidationErrors(['hero.lede', 'contact.email', 'social.github', 'seo']);

        $this->getJson('/api/site-settings')->assertExactJson(['data' => $saved]);
    }
}
