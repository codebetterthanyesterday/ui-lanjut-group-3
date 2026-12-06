<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminMemberApiTest extends TestCase
{
    use RefreshDatabase;

    private array $auth;

    protected function setUp(): void
    {
        parent::setUp();

        $token = User::factory()->create()->createToken('cms')->plainTextToken;
        $this->auth = ['Authorization' => "Bearer {$token}"];
    }

    private function validPayload(array $overrides = []): array
    {
        return [
            'name' => 'Deopatria',
            'role' => 'Frontend Developer',
            'role_key' => 'frontend',
            'tone' => 'sage',
            'bio' => 'Membuat form yang nyaman.',
            'is_available' => true,
            'skills' => [['name' => 'Vue.js', 'level' => 80]],
            'socials' => ['github' => 'deo', 'website' => 'https://deo.test'],
            'experiences' => [
                ['period' => '2026', 'title' => 'Frontend', 'org' => "3's Studio"],
                ['period' => '2025', 'title' => 'Magang', 'org' => 'Studio Lain', 'description' => 'Membuat landing page.'],
            ],
            ...$overrides,
        ];
    }

    public function test_every_admin_endpoint_requires_a_token(): void
    {
        $member = Member::factory()->create();

        $this->getJson('/api/admin/members')->assertUnauthorized();
        $this->postJson('/api/admin/members', $this->validPayload())->assertUnauthorized();
        $this->getJson("/api/admin/members/{$member->id}")->assertUnauthorized();
        $this->patchJson("/api/admin/members/{$member->id}", ['is_available' => false])->assertUnauthorized();
        $this->deleteJson("/api/admin/members/{$member->id}")->assertUnauthorized();

        $this->assertDatabaseCount('members', 1);
        $this->assertTrue($member->fresh()->is_available);
    }

    public function test_store_creates_member_with_slug_and_experiences(): void
    {
        $this->postJson('/api/admin/members', $this->validPayload(), $this->auth)
            ->assertCreated()
            ->assertJsonPath('data.slug', 'deopatria')
            ->assertJsonPath('data.tone', 'sage')
            ->assertJsonPath('data.experiences.0.title', 'Frontend')
            ->assertJsonPath('data.experiences.1.description', 'Membuat landing page.')
            ->assertJsonPath('data.socials.website', 'https://deo.test');

        $this->assertDatabaseCount('member_experiences', 2);
    }

    public function test_store_with_empty_body_returns_422_per_field_in_indonesian(): void
    {
        $this->postJson('/api/admin/members', [], $this->auth)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'role', 'role_key', 'tone'])
            ->assertJsonPath('errors.name.0', 'Nama wajib diisi.')
            ->assertJsonPath('errors.role_key.0', 'Kelompok peran wajib diisi.');
    }

    public function test_store_rejects_invalid_values(): void
    {
        Member::factory()->create(['slug' => 'dipakai']);

        $this->postJson('/api/admin/members', $this->validPayload([
            'slug' => 'dipakai',
            'role_key' => 'manager',
            'tone' => 'merah',
            'email' => 'bukan-email',
            'skills' => [['name' => 'Vue.js', 'level' => 150]],
            'socials' => ['website' => 'deo.test', 'tiktok' => 'deo'],
            'experiences' => [['period' => '2026']],
        ]), $this->auth)
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'slug', 'role_key', 'tone', 'email', 'skills.0.level', 'socials', 'socials.website',
                'experiences.0.title', 'experiences.0.org',
            ])
            ->assertJsonPath('errors.slug.0', 'Slug sudah dipakai anggota lain.');
    }

    public function test_show_includes_drafts_for_the_cms(): void
    {
        $member = Member::factory()->create();
        $member->projects()->attach(Project::factory()->draft()->create());

        $this->getJson("/api/admin/members/{$member->id}", $this->auth)
            ->assertOk()
            ->assertJsonCount(1, 'data.projects')
            ->assertJsonPath('data.projects.0.status', 'draft');
    }

    public function test_patch_can_toggle_availability_only(): void
    {
        $member = Member::factory()->create(['name' => 'Rizki']);
        $member->experiences()->create(['period' => '2026', 'title' => 'QA', 'org' => 'Tim']);

        $this->patchJson("/api/admin/members/{$member->id}", ['is_available' => false], $this->auth)
            ->assertOk()
            ->assertJsonPath('data.available', false)
            ->assertJsonPath('data.name', 'Rizki')
            ->assertJsonCount(1, 'data.experiences');
    }

    public function test_reorder_updates_sort_order_and_requires_valid_ids(): void
    {
        $a = Member::factory()->create(['name' => 'Pertama', 'sort_order' => 0]);
        $b = Member::factory()->create(['name' => 'Kedua', 'sort_order' => 1]);
        $c = Member::factory()->create(['name' => 'Ketiga', 'sort_order' => 2]);

        $this->patchJson('/api/admin/members/reorder', ['ids' => [$c->id, $a->id, $b->id]])
            ->assertUnauthorized();

        $this->patchJson('/api/admin/members/reorder', ['ids' => []], $this->auth)
            ->assertUnprocessable()
            ->assertJsonValidationErrors('ids');

        $this->patchJson('/api/admin/members/reorder', ['ids' => [$c->id, $a->id, $b->id]], $this->auth)
            ->assertOk()
            ->assertJsonPath('data.0.id', $c->id)
            ->assertJsonPath('data.1.id', $a->id)
            ->assertJsonPath('data.2.id', $b->id);

        $publicSlugs = collect($this->getJson('/api/members')->json('data'))->pluck('id')->all();
        $this->assertSame([$c->id, $a->id, $b->id], $publicSlugs);
    }

    public function test_update_replaces_experiences_in_the_given_order(): void
    {
        $member = Member::factory()->create();
        $member->experiences()->create(['period' => '2024', 'title' => 'Lama', 'org' => 'Tim']);

        $this->putJson("/api/admin/members/{$member->id}", [
            'experiences' => [
                ['period' => '2026', 'title' => 'Baru', 'org' => 'Tim'],
                ['period' => '2025', 'title' => 'Tengah', 'org' => 'Tim'],
            ],
        ], $this->auth)
            ->assertOk()
            ->assertJsonPath('data.experiences.0.title', 'Baru')
            ->assertJsonPath('data.experiences.1.title', 'Tengah');

        $this->assertDatabaseMissing('member_experiences', ['title' => 'Lama']);
    }

    public function test_update_keeps_own_slug_without_unique_error(): void
    {
        $member = Member::factory()->create(['slug' => 'adam']);

        $this->putJson("/api/admin/members/{$member->id}", ['slug' => 'adam', 'role' => 'Backend'], $this->auth)
            ->assertOk()
            ->assertJsonPath('data.role', 'Backend');
    }

    public function test_destroy_soft_deletes_and_hides_from_public(): void
    {
        $member = Member::factory()->create(['name' => 'Junhaikal']);

        $this->deleteJson("/api/admin/members/{$member->id}", [], $this->auth)->assertNoContent();

        $this->assertSoftDeleted($member);
        $this->getJson('/api/members/junhaikal')->assertNotFound();
        $this->getJson("/api/admin/members/{$member->id}", $this->auth)->assertNotFound();
    }
}
