<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\Member;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Logo organisasi di pengalaman anggota (E10-06). */
class MemberExperienceLogoApiTest extends TestCase
{
    use RefreshDatabase;

    private array $headers;

    protected function setUp(): void
    {
        parent::setUp();
        $user = User::factory()->create();
        $this->headers = ['Authorization' => 'Bearer '.$user->createToken('cms')->plainTextToken];
    }

    private function media(string $name, ?string $alt = null): Media
    {
        return Media::create([
            'disk' => 'public',
            'path' => "media/2026/12/{$name}.png",
            'original_name' => "{$name}.png",
            'mime_type' => 'image/png',
            'size' => 500,
            'alt_text' => $alt,
            'width' => 256,
            'height' => 256,
        ]);
    }

    private function experiences(?int $logoId): array
    {
        return [
            ['period' => '2026', 'title' => 'Frontend', 'org' => 'Gatra Studio', 'logo_media_id' => $logoId],
            ['period' => '2025', 'title' => 'Asisten Lab', 'org' => 'Lab RPL'],
        ];
    }

    public function test_create_and_update_save_the_logo_and_public_detail_shows_it(): void
    {
        $logo = $this->media('gatra');
        $created = $this->postJson('/api/admin/members', [
            'name' => 'Nadia',
            'role' => 'Frontend',
            'role_key' => 'frontend',
            'tone' => 'sage',
            'experiences' => $this->experiences($logo->id),
        ], $this->headers)->assertCreated();

        $created->assertJsonPath('data.experiences.0.logo_media_id', $logo->id)
            ->assertJsonPath('data.experiences.0.logo', [
                'id' => $logo->id,
                'url' => $logo->url,
                'alt' => 'Gatra Studio',
                'width' => 256,
                'height' => 256,
            ])
            ->assertJsonPath('data.experiences.1.logo', null);

        $this->getJson('/api/members/nadia')
            ->assertJsonPath('data.experiences.0.logo.url', $logo->url)
            ->assertJsonPath('data.experiences.1.logo', null)
            ->assertJsonMissingPath('data.experiences.0.logo_media_id');

        $other = $this->media('lab', 'Logo Lab RPL');
        $id = $created->json('data.id');
        $this->patchJson("/api/admin/members/{$id}", [
            'experiences' => [
                ['period' => '2026', 'title' => 'Frontend', 'org' => 'Gatra Studio'],
                ['period' => '2025', 'title' => 'Asisten Lab', 'org' => 'Lab RPL', 'logo_media_id' => $other->id],
            ],
        ], $this->headers)
            ->assertOk()
            ->assertJsonPath('data.experiences.0.logo', null)
            ->assertJsonPath('data.experiences.1.logo.alt', 'Logo Lab RPL');
    }

    public function test_logo_must_exist_and_deleted_media_gives_null(): void
    {
        $member = Member::factory()->create(['name' => 'Rafi']);

        $this->patchJson("/api/admin/members/{$member->id}", [
            'experiences' => $this->experiences(99999),
        ], $this->headers)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['experiences.0.logo_media_id' => 'Logo organisasi tidak ditemukan.']);

        $logo = $this->media('hapus');
        $this->patchJson("/api/admin/members/{$member->id}", [
            'experiences' => $this->experiences($logo->id),
        ], $this->headers)->assertOk();

        $this->deleteJson("/api/admin/media/{$logo->id}", [], $this->headers)->assertConflict();
        $logo->delete();
        $this->getJson('/api/members/rafi')
            ->assertJsonPath('data.experiences.0.logo', null)
            ->assertJsonPath('data.experiences.0.org', 'Gatra Studio');
    }

    public function test_logos_are_eager_loaded(): void
    {
        $member = Member::factory()->create(['name' => 'Banyak']);
        foreach (range(1, 5) as $i) {
            $member->experiences()->create([
                'period' => "20{$i}",
                'title' => 'Peran',
                'org' => "Org {$i}",
                'logo_media_id' => $this->media("l{$i}")->id,
                'sort_order' => $i,
            ]);
        }

        DB::enableQueryLog();
        $this->getJson('/api/members/banyak')->assertJsonCount(5, 'data.experiences');
        $media = collect(DB::getQueryLog())->filter(fn ($q) => str_contains($q['query'], 'from "media"'));
        $this->assertCount(1, $media);
    }
}
