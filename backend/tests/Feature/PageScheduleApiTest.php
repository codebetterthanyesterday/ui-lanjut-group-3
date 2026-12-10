<?php

namespace Tests\Feature;

use App\Models\PageContent;
use App\Models\PageRevision;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/** Jadwal terbit otomatis (E9-21). */
class PageScheduleApiTest extends TestCase
{
    use RefreshDatabase;

    private array $headers;

    protected function setUp(): void
    {
        parent::setUp();

        Carbon::setTestNow(Carbon::parse('2026-12-10 09:00:00', config('app.timezone')));
        $user = User::factory()->create(['name' => 'Fathin']);
        $this->headers = ['Authorization' => 'Bearer '.$user->createToken('cms')->plainTextToken];
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function saveDraft(string $text, string $key = 'home'): void
    {
        $this->putJson("/api/admin/pages/{$key}", ['content' => ['hero' => ['lede' => $text]]], $this->headers)
            ->assertOk();
    }

    private function schedule(string $at, string $key = 'home')
    {
        return $this->postJson("/api/admin/pages/{$key}/schedule", ['publish_at' => $at], $this->headers);
    }

    public function test_routes_require_a_session(): void
    {
        $this->postJson('/api/admin/pages/home/schedule', ['publish_at' => '2026-12-11T09:00:00+07:00'])
            ->assertUnauthorized();
        $this->deleteJson('/api/admin/pages/home/schedule')->assertUnauthorized();
    }

    public function test_scheduling_a_draft_stores_the_time_and_who_scheduled_it(): void
    {
        $this->saveDraft('Terbit besok.');

        $this->schedule('2026-12-11T02:00:00Z')
            ->assertOk()
            ->assertJsonPath('data.scheduled_at', '2026-12-11T09:00:00+07:00')
            ->assertJsonPath('data.scheduled_by', 'Fathin')
            ->assertJsonPath('data.has_draft', true);

        // Situs publik belum berubah.
        $this->getJson('/api/pages/home')->assertOk()->assertJsonPath('data.content', []);
    }

    public function test_cannot_schedule_without_a_draft(): void
    {
        $this->schedule('2026-12-11T09:00:00+07:00')
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Simpan draf dulu sebelum menjadwalkan.');
    }

    public function test_publish_time_must_be_a_valid_future_time(): void
    {
        $this->saveDraft('Draf.');

        $this->schedule('2026-12-10T08:59:00+07:00')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['publish_at' => 'Waktu terbit harus setelah sekarang.']);
        $this->schedule('bukan tanggal')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['publish_at' => 'Waktu terbit tidak valid.']);
        $this->postJson('/api/admin/pages/home/schedule', [], $this->headers)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['publish_at' => 'Waktu terbit wajib diisi.']);
        $this->assertNull(PageContent::forKey('home')->scheduled_at);
    }

    public function test_cancel_clears_the_schedule_and_keeps_the_draft(): void
    {
        $this->saveDraft('Draf.');
        $this->schedule('2026-12-11T09:00:00+07:00')->assertOk();

        $this->deleteJson('/api/admin/pages/home/schedule', [], $this->headers)
            ->assertOk()
            ->assertJsonPath('data.scheduled_at', null)
            ->assertJsonPath('data.scheduled_by', null)
            ->assertJsonPath('data.draft.hero.lede', 'Draf.');

        $this->travelTo(Carbon::parse('2026-12-12 09:00:00'));
        $this->getJson('/api/pages/home')->assertJsonPath('data.content', []);
    }

    public function test_saving_a_new_draft_keeps_the_schedule_and_the_newest_draft_is_published(): void
    {
        $this->saveDraft('Draf pertama.');
        $this->schedule('2026-12-11T09:00:00+07:00')->assertOk();
        $this->saveDraft('Draf terbaru.');

        $this->getJson('/api/admin/pages/home', $this->headers)
            ->assertJsonPath('data.scheduled_at', '2026-12-11T09:00:00+07:00');

        $this->travelTo(Carbon::parse('2026-12-11 09:00:00'));
        $this->getJson('/api/pages/home')->assertJsonPath('data.content.hero.lede', 'Draf terbaru.');
    }

    public function test_manual_publish_and_discard_clear_the_schedule(): void
    {
        $this->saveDraft('Draf.');
        $this->schedule('2026-12-11T09:00:00+07:00')->assertOk();
        $this->postJson('/api/admin/pages/home/publish', [], $this->headers)
            ->assertOk()
            ->assertJsonPath('data.scheduled_at', null);

        $this->saveDraft('Draf lagi.');
        $this->schedule('2026-12-11T09:00:00+07:00')->assertOk();
        $this->deleteJson('/api/admin/pages/home/draft', [], $this->headers)->assertNoContent();

        $this->getJson('/api/admin/pages/home', $this->headers)
            ->assertJsonPath('data.scheduled_at', null)
            ->assertJsonPath('data.has_draft', false);
    }

    public function test_not_yet_due_page_stays_a_draft(): void
    {
        $this->saveDraft('Nanti.');
        $this->schedule('2026-12-10T10:00:00+07:00')->assertOk();

        $this->travelTo(Carbon::parse('2026-12-10 09:59:59'));
        $this->artisan('pages:publish-scheduled')
            ->expectsOutput('Tidak ada halaman yang jatuh tempo.')
            ->assertSuccessful();
        $this->getJson('/api/pages/home')->assertJsonPath('data.content', []);
        $this->assertSame(0, PageRevision::count());
    }

    public function test_command_publishes_due_pages_and_records_a_revision_by_the_scheduler(): void
    {
        $this->saveDraft('Terjadwal.');
        $this->schedule('2026-12-10T10:00:00+07:00')->assertOk();
        $this->putJson('/api/admin/pages/about', ['content' => ['intro' => ['manifesto' => 'Tidak dijadwalkan.']]], $this->headers)
            ->assertOk();

        $this->travelTo(Carbon::parse('2026-12-10 10:00:00'));
        $this->artisan('pages:publish-scheduled')
            ->expectsOutput('Diterbitkan: home')
            ->assertSuccessful();

        $page = PageContent::forKey('home');
        $this->assertNull($page->draft);
        $this->assertNull($page->scheduled_at);
        $this->assertSame('Terjadwal.', $page->published['hero']['lede']);
        $this->assertTrue($page->published_at->equalTo(Carbon::parse('2026-12-10 10:00:00')));
        $this->assertTrue(PageContent::forKey('about')->hasDraft());

        $this->getJson('/api/admin/pages/home/revisions', $this->headers)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.content.hero.lede', 'Terjadwal.')
            ->assertJsonPath('data.0.published_by', 'Fathin');
    }

    public function test_public_get_publishes_a_due_page_without_cron(): void
    {
        $this->saveDraft('Tanpa cron.');
        $this->schedule('2026-12-10T10:00:00+07:00')->assertOk();

        $this->travelTo(Carbon::parse('2026-12-10 10:01:00'));
        $this->getJson('/api/pages/home')
            ->assertOk()
            ->assertJsonPath('data.content.hero.lede', 'Tanpa cron.');
        $this->assertSame(1, PageRevision::where('page_key', 'home')->count());

        // Dibaca lagi tidak membuat revisi baru.
        $this->getJson('/api/pages/home');
        $this->assertSame(1, PageRevision::where('page_key', 'home')->count());
    }

    public function test_site_settings_and_admin_list_also_publish_due_pages(): void
    {
        $this->putJson('/api/admin/pages/global', ['content' => ['contact' => ['email' => 'baru@3s.test']]], $this->headers)
            ->assertOk();
        $this->schedule('2026-12-10T10:00:00+07:00', 'global')->assertOk();

        $this->getJson('/api/admin/pages', $this->headers)
            ->assertJsonPath('data.0.scheduled_at', '2026-12-10T10:00:00+07:00');

        $this->travelTo(Carbon::parse('2026-12-10 10:00:00'));
        $this->getJson('/api/site-settings')->assertJsonPath('data.contact.email', 'baru@3s.test');
        $this->getJson('/api/admin/pages', $this->headers)
            ->assertJsonPath('data.0.scheduled_at', null)
            ->assertJsonPath('data.0.has_draft', false);
    }

    public function test_command_is_scheduled_every_minute(): void
    {
        $this->artisan('schedule:list')
            ->expectsOutputToContain('pages:publish-scheduled')
            ->assertSuccessful();
    }
}
