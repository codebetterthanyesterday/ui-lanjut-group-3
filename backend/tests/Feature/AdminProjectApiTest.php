<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Member;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminProjectApiTest extends TestCase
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
            'title' => 'Sistem Kasir Kopi',
            'summary' => 'Aplikasi kasir offline-first untuk kedai kopi.',
            'body' => 'Cerita lengkap proyek sistem kasir.',
            'year' => 2026,
            'client' => 'Kopi Kala',
            'status' => Project::STATUS_DRAFT,
            'is_featured' => true,
            'tone' => 'sage',
            'highlights' => ['Mode offline', 'Sinkron otomatis'],
            'stack' => ['Vue 3', 'Laravel'],
            'seo_title' => 'Kasir Kopi Kala',
            'seo_description' => 'Studi kasus sistem kasir.',
            ...$overrides,
        ];
    }

    public function test_every_admin_project_endpoint_requires_a_token(): void
    {
        $project = Project::factory()->create();

        $this->getJson('/api/admin/projects')->assertUnauthorized();
        $this->postJson('/api/admin/projects', $this->validPayload())->assertUnauthorized();
        $this->getJson("/api/admin/projects/{$project->id}")->assertUnauthorized();
        $this->patchJson("/api/admin/projects/{$project->id}", ['status' => Project::STATUS_ARCHIVED])->assertUnauthorized();
        $this->deleteJson("/api/admin/projects/{$project->id}")->assertUnauthorized();

        $this->assertDatabaseCount('projects', 1);
        $this->assertSame(Project::STATUS_PUBLISHED, $project->fresh()->status);
    }

    public function test_index_returns_all_statuses_with_pagination_and_filters(): void
    {
        $web = Category::create(['name' => 'Web App']);
        $mobile = Category::create(['name' => 'Mobile']);

        Project::factory()->featured()->create([
            'title' => 'Gatra Tiket',
            'category_id' => $web->id,
            'year' => 2026,
            'status' => Project::STATUS_PUBLISHED,
        ]);
        Project::factory()->draft()->create([
            'title' => 'Kopi Kala POS',
            'category_id' => $mobile->id,
            'year' => 2025,
            'client' => 'Kopi Kala',
        ]);
        Project::factory()->archived()->create([
            'title' => 'Arsip Lama',
            'category_id' => $web->id,
            'year' => 2024,
        ]);

        // Tanpa filter: semua status tampil + metadata paginasi
        $this->getJson('/api/admin/projects?per_page=2', $this->auth)
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.total', 3)
            ->assertJsonPath('meta.per_page', 2)
            ->assertJsonPath('meta.last_page', 2);

        // Pencarian + filter status
        $this->getJson('/api/admin/projects?search=Kala&status=draft', $this->auth)
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'Kopi Kala POS')
            ->assertJsonPath('data.0.status', 'draft');

        // Filter kategori + pengurutan judul
        $this->getJson('/api/admin/projects?category=web-app&sort=title_asc', $this->auth)
            ->assertOk()
            ->assertJsonPath('data.0.title', 'Arsip Lama')
            ->assertJsonPath('data.1.title', 'Gatra Tiket');

        // Filter featured
        $this->getJson('/api/admin/projects?featured=1', $this->auth)
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'Gatra Tiket');
    }

    public function test_index_rejects_invalid_filter_parameters(): void
    {
        $this->getJson('/api/admin/projects?status=hilang&sort=acak', $this->auth)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['status', 'sort']);
    }

    public function test_store_creates_project_with_slug_and_synced_members(): void
    {
        $category = Category::create(['name' => 'Web App']);
        $adam = Member::factory()->create(['name' => 'Adam']);
        $fathin = Member::factory()->create(['name' => 'Fathin']);

        $this->postJson('/api/admin/projects', $this->validPayload([
            'category_id' => $category->id,
            'status' => Project::STATUS_PUBLISHED,
            'members' => [
                ['id' => $adam->id, 'contribution' => 'Backend API'],
                ['id' => $fathin->id, 'contribution' => 'Frontend UI'],
            ],
        ]), $this->auth)
            ->assertCreated()
            ->assertJsonPath('data.slug', 'sistem-kasir-kopi')
            ->assertJsonPath('data.category_id', $category->id)
            ->assertJsonPath('data.status', Project::STATUS_PUBLISHED)
            ->assertJsonPath('data.featured', true)
            ->assertJsonPath('data.members.0.id', $adam->id)
            ->assertJsonPath('data.members.0.contribution', 'Backend API')
            ->assertJsonPath('data.members.1.id', $fathin->id);

        $this->assertDatabaseCount('project_member', 2);
        $this->assertNotNull(Project::first()->published_at);
    }

    public function test_store_with_empty_body_returns_422_in_indonesian(): void
    {
        $this->postJson('/api/admin/projects', [], $this->auth)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['title', 'tone'])
            ->assertJsonPath('errors.title.0', 'Judul wajib diisi.')
            ->assertJsonPath('errors.tone.0', 'Warna kartu wajib diisi.');
    }

    public function test_store_rejects_invalid_values(): void
    {
        Project::factory()->create(['slug' => 'sudah-ada']);
        $member = Member::factory()->create();

        $this->postJson('/api/admin/projects', $this->validPayload([
            'slug' => 'sudah-ada',
            'tone' => 'ungu',
            'status' => 'pending',
            'year' => 1995,
            'category_id' => 999,
            'members' => [
                ['id' => $member->id],
                ['id' => $member->id],
            ],
        ]), $this->auth)
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'slug', 'tone', 'status', 'year', 'category_id', 'members.0.id', 'members.1.id',
            ])
            ->assertJsonPath('errors.slug.0', 'Slug sudah dipakai proyek lain.');
    }

    public function test_show_includes_admin_fields(): void
    {
        $project = Project::factory()->draft()->create([
            'title' => 'Draf Rahasia',
            'seo_title' => 'Judul SEO',
        ]);

        $this->getJson("/api/admin/projects/{$project->id}", $this->auth)
            ->assertOk()
            ->assertJsonPath('data.status', Project::STATUS_DRAFT)
            ->assertJsonPath('data.seo_title', 'Judul SEO');
    }

    public function test_patch_can_update_status_and_featured_without_wiping_members(): void
    {
        $member = Member::factory()->create();
        $project = Project::factory()->draft()->create(['title' => 'Proyek Uji']);
        $project->members()->attach($member, ['contribution' => 'Fullstack', 'sort_order' => 0]);

        $this->patchJson("/api/admin/projects/{$project->id}", [
            'status' => Project::STATUS_PUBLISHED,
            'is_featured' => true,
        ], $this->auth)
            ->assertOk()
            ->assertJsonPath('data.status', Project::STATUS_PUBLISHED)
            ->assertJsonPath('data.featured', true)
            ->assertJsonPath('data.title', 'Proyek Uji')
            ->assertJsonCount(1, 'data.members');
    }

    public function test_update_replaces_members_and_keeps_own_slug(): void
    {
        $old = Member::factory()->create(['name' => 'Lama']);
        $new = Member::factory()->create(['name' => 'Baru']);
        $project = Project::factory()->create(['slug' => 'proyek-kita']);
        $project->members()->attach($old, ['contribution' => 'Lama', 'sort_order' => 0]);

        $this->putJson("/api/admin/projects/{$project->id}", [
            'slug' => 'proyek-kita',
            'title' => 'Proyek Kita v2',
            'members' => [
                ['id' => $new->id, 'contribution' => 'Lead'],
            ],
        ], $this->auth)
            ->assertOk()
            ->assertJsonPath('data.title', 'Proyek Kita v2')
            ->assertJsonCount(1, 'data.members')
            ->assertJsonPath('data.members.0.id', $new->id);
    }

    public function test_destroy_soft_deletes_and_hides_project(): void
    {
        $project = Project::factory()->create(['title' => 'Akan Dihapus']);

        $this->deleteJson("/api/admin/projects/{$project->id}", [], $this->auth)->assertNoContent();

        $this->assertSoftDeleted($project);
        $this->getJson("/api/projects/{$project->slug}")->assertNotFound();
        $this->getJson("/api/admin/projects/{$project->id}", $this->auth)->assertNotFound();
    }

    public function test_reorder_updates_featured_project_sort_order(): void
    {
        $first = Project::factory()->featured()->create(['title' => 'Baru', 'year' => 2026, 'sort_order' => 0]);
        $second = Project::factory()->featured()->create(['title' => 'Lama', 'year' => 2024, 'sort_order' => 1]);

        $this->patchJson('/api/admin/projects/reorder', ['ids' => [$second->id, $first->id]])
            ->assertUnauthorized();

        $this->patchJson('/api/admin/projects/reorder', ['ids' => [$second->id, $second->id]], $this->auth)
            ->assertUnprocessable()
            ->assertJsonValidationErrors('ids.0');

        $this->patchJson('/api/admin/projects/reorder', ['ids' => [$second->id, $first->id]], $this->auth)
            ->assertOk()
            ->assertJsonPath('data.0.id', $second->id)
            ->assertJsonPath('data.1.id', $first->id);

        $featuredIds = collect($this->getJson('/api/projects?featured=1')->json('data'))->pluck('id')->all();
        $this->assertSame([$second->id, $first->id], $featuredIds);
    }
}
