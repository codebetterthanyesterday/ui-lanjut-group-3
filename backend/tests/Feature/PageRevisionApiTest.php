<?php

namespace Tests\Feature;

use App\Models\PageRevision;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PageRevisionApiTest extends TestCase
{
    use RefreshDatabase;

    private array $headers;

    protected function setUp(): void
    {
        parent::setUp();

        $user = User::factory()->create(['name' => 'Fathin']);
        $this->headers = ['Authorization' => 'Bearer '.$user->createToken('cms')->plainTextToken];
    }

    private function publish(string $key, array $content): void
    {
        $this->putJson("/api/admin/pages/{$key}", ['content' => $content], $this->headers)->assertOk();
        $this->postJson("/api/admin/pages/{$key}/publish", [], $this->headers)->assertOk();
    }

    private function lede(string $text): array
    {
        return ['hero' => ['lede' => $text]];
    }

    public function test_routes_require_a_session(): void
    {
        $this->getJson('/api/admin/pages/home/revisions')->assertUnauthorized();
        $this->postJson('/api/admin/pages/home/revisions/1/restore')->assertUnauthorized();
    }

    public function test_every_publish_records_a_revision_newest_first(): void
    {
        $this->publish('home', $this->lede('Versi satu.'));
        $this->publish('home', $this->lede('Versi dua.'));
        $this->publish('about', ['intro' => ['manifesto' => 'Halaman lain.']]);

        $response = $this->getJson('/api/admin/pages/home/revisions', $this->headers)->assertOk();

        $this->assertSame(
            ['Versi dua.', 'Versi satu.'],
            collect($response->json('data'))->pluck('content.hero.lede')->all(),
        );
        $response->assertJsonPath('data.0.published_by', 'Fathin')
            ->assertJsonPath('data.0.page_key', 'home');
        $this->assertNotNull($response->json('data.0.published_at'));
    }

    public function test_saving_a_draft_does_not_record_a_revision(): void
    {
        $this->putJson('/api/admin/pages/home', ['content' => $this->lede('Draf.')], $this->headers);

        $this->getJson('/api/admin/pages/home/revisions', $this->headers)->assertExactJson(['data' => []]);
    }

    public function test_only_the_latest_twenty_revisions_are_kept(): void
    {
        foreach (range(1, PageRevision::LIMIT + 3) as $i) {
            $this->publish('not-found', ['message' => ['title' => "Versi {$i}"]]);
        }

        $titles = collect($this->getJson('/api/admin/pages/not-found/revisions', $this->headers)->json('data'))
            ->pluck('content.message.title');

        $this->assertCount(PageRevision::LIMIT, $titles);
        $this->assertSame('Versi 23', $titles->first());
        $this->assertSame('Versi 4', $titles->last());
        $this->assertSame(PageRevision::LIMIT, PageRevision::where('page_key', 'not-found')->count());
    }

    public function test_restore_fills_the_draft_without_changing_the_public_site(): void
    {
        $this->publish('home', $this->lede('Lama.'));
        $this->publish('home', $this->lede('Baru.'));
        $old = PageRevision::where('page_key', 'home')->oldest('id')->first();

        $this->postJson("/api/admin/pages/home/revisions/{$old->id}/restore", [], $this->headers)
            ->assertOk()
            ->assertJsonPath('data.draft.hero.lede', 'Lama.')
            ->assertJsonPath('data.published.hero.lede', 'Baru.')
            ->assertJsonPath('data.has_draft', true);

        $this->getJson('/api/pages/home')->assertJsonPath('data.content.hero.lede', 'Baru.');

        // Setelah diterbitkan, versi lama kembali tampil dan tercatat sebagai revisi baru.
        $this->postJson('/api/admin/pages/home/publish', [], $this->headers)->assertOk();
        $this->getJson('/api/pages/home')->assertJsonPath('data.content.hero.lede', 'Lama.');
        $this->assertSame(3, PageRevision::where('page_key', 'home')->count());
    }

    public function test_restore_rejects_a_revision_from_another_page_or_unknown_id(): void
    {
        $this->publish('about', ['intro' => ['manifesto' => 'Tentang.']]);
        $revision = PageRevision::first();

        $this->postJson("/api/admin/pages/home/revisions/{$revision->id}/restore", [], $this->headers)
            ->assertNotFound();
        $this->postJson('/api/admin/pages/home/revisions/999/restore', [], $this->headers)
            ->assertNotFound()
            ->assertExactJson(['message' => 'Revisi tidak ditemukan.']);
        $this->postJson('/api/admin/pages/home/revisions/abc/restore', [], $this->headers)
            ->assertNotFound();
    }

    public function test_site_settings_changes_are_recorded_only_for_changed_pages(): void
    {
        $this->putJson('/api/admin/site-settings', ['hero' => ['lede' => 'Halo']], $this->headers)->assertOk();
        $this->assertSame(['home'], PageRevision::pluck('page_key')->unique()->values()->all());

        // Simpan ulang tanpa perubahan: tidak ada revisi baru.
        $this->putJson('/api/admin/site-settings', ['hero' => ['lede' => 'Halo']], $this->headers)->assertOk();
        $this->assertSame(1, PageRevision::count());
    }

    public function test_trimming_one_page_keeps_revisions_of_other_pages(): void
    {
        $this->publish('home', $this->lede('Beranda tetap.'));
        foreach (range(1, PageRevision::LIMIT + 1) as $i) {
            $this->publish('not-found', ['message' => ['title' => "Versi {$i}"]]);
        }

        $this->getJson('/api/admin/pages/home/revisions', $this->headers)
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.content.hero.lede', 'Beranda tetap.');
    }

    public function test_restored_revision_goes_live_after_publishing_again(): void
    {
        $this->publish('home', $this->lede('Lama.'));
        $this->publish('home', $this->lede('Baru.'));
        $old = PageRevision::where('page_key', 'home')->oldest('id')->first();

        $this->postJson("/api/admin/pages/home/revisions/{$old->id}/restore", [], $this->headers)
            ->assertOk()
            ->assertJsonPath('data.draft.hero.lede', 'Lama.')
            ->assertJsonPath('data.published.hero.lede', 'Baru.')
            ->assertJsonPath('data.has_draft', true)
            ->assertJsonPath('data.updated_by', 'Fathin');
        $this->getJson('/api/pages/home')->assertJsonPath('data.content.hero.lede', 'Baru.');

        $this->postJson('/api/admin/pages/home/publish', [], $this->headers)->assertOk();
        $this->getJson('/api/pages/home')->assertJsonPath('data.content.hero.lede', 'Lama.');
        $this->assertSame(3, PageRevision::where('page_key', 'home')->count());
    }

    public function test_revision_of_a_deleted_admin_has_no_publisher_name(): void
    {
        $this->publish('home', $this->lede('Versi.'));
        PageRevision::query()->update(['published_by' => null]);

        $this->getJson('/api/admin/pages/home/revisions', $this->headers)
            ->assertJsonPath('data.0.published_by', null);
    }
}
