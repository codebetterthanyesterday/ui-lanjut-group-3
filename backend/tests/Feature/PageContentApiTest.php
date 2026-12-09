<?php

namespace Tests\Feature;

use App\Models\PageContent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PageContentApiTest extends TestCase
{
    use RefreshDatabase;

    private function adminHeaders(): array
    {
        $token = User::factory()->create()->createToken('cms')->plainTextToken;

        return ['Authorization' => "Bearer {$token}"];
    }

    public function test_public_page_is_empty_before_anything_is_published(): void
    {
        $this->getJson('/api/pages/home')
            ->assertOk()
            ->assertJsonPath('data.key', 'home')
            ->assertJsonPath('data.published_at', null);

        $this->assertSame([], $this->getJson('/api/pages/home')->json('data.content'));
    }

    public function test_unknown_page_key_is_not_found(): void
    {
        $this->getJson('/api/pages/rahasia')->assertNotFound();
        $this->getJson('/api/admin/pages/rahasia', $this->adminHeaders())->assertNotFound();
    }

    public function test_admin_routes_require_a_session(): void
    {
        $this->getJson('/api/admin/pages')->assertUnauthorized();
        $this->putJson('/api/admin/pages/home', ['content' => []])->assertUnauthorized();
        $this->postJson('/api/admin/pages/home/publish')->assertUnauthorized();
        $this->deleteJson('/api/admin/pages/home/draft')->assertUnauthorized();
    }

    public function test_index_lists_every_visitor_page(): void
    {
        $response = $this->getJson('/api/admin/pages', $this->adminHeaders())->assertOk();

        $this->assertSame(PageContent::KEYS, collect($response->json('data'))->pluck('key')->all());
    }

    public function test_draft_stays_private_until_it_is_published(): void
    {
        $headers = $this->adminHeaders();
        $content = ['hero' => ['title' => 'Karya yang tumbuh bersama pengguna.']];

        $this->putJson('/api/admin/pages/home', ['content' => $content], $headers)
            ->assertOk()
            ->assertJsonPath('data.draft', $content)
            ->assertJsonPath('data.has_draft', true);

        $this->assertSame([], $this->getJson('/api/pages/home')->json('data.content'));

        $this->postJson('/api/admin/pages/home/publish', [], $headers)
            ->assertOk()
            ->assertJsonPath('data.published', $content)
            ->assertJsonPath('data.has_draft', false);

        $this->getJson('/api/pages/home')->assertJsonPath('data.content', $content);
    }

    public function test_publish_without_a_draft_is_rejected(): void
    {
        $this->postJson('/api/admin/pages/about/publish', [], $this->adminHeaders())
            ->assertUnprocessable();
    }

    public function test_discarding_a_draft_keeps_the_published_version(): void
    {
        $headers = $this->adminHeaders();
        $live = ['intro' => ['manifesto' => 'Versi terbit.']];

        $this->putJson('/api/admin/pages/about', ['content' => $live], $headers);
        $this->postJson('/api/admin/pages/about/publish', [], $headers);
        $this->putJson('/api/admin/pages/about', ['content' => ['intro' => ['manifesto' => 'Coretan.']]], $headers);

        $this->deleteJson('/api/admin/pages/about/draft', [], $headers)->assertNoContent();

        $this->getJson('/api/admin/pages/about', $headers)
            ->assertJsonPath('data.draft', null)
            ->assertJsonPath('data.published', $live);
        $this->getJson('/api/pages/about')->assertJsonPath('data.content', $live);
    }

    public function test_site_settings_reads_from_published_pages(): void
    {
        $headers = $this->adminHeaders();
        $this->putJson('/api/admin/pages/global', ['content' => ['contact' => ['email' => 'halo@example.test']]], $headers);
        $this->postJson('/api/admin/pages/global/publish', [], $headers);

        $this->getJson('/api/site-settings')
            ->assertExactJson(['data' => ['contact' => ['email' => 'halo@example.test']]]);
    }
}
