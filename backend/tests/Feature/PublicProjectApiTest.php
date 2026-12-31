<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Member;
use App\Models\Project;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PublicProjectApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_list_only_contains_published_projects(): void
    {
        Project::factory()->create(['title' => 'Terbit']);
        Project::factory()->draft()->create(['title' => 'Draf']);
        Project::factory()->archived()->create(['title' => 'Arsip']);
        Project::factory()->create(['title' => 'Dihapus'])->delete();

        $this->getJson('/api/projects')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'Terbit')
            ->assertJsonPath('meta.total', 1);
    }

    public function test_project_shape_matches_the_frontend(): void
    {
        $category = Category::create(['name' => 'Web App']);
        $member = Member::factory()->create(['name' => 'Fathin', 'role' => 'Fullstack', 'tone' => 'lime']);
        $project = Project::factory()->featured()->create([
            'title' => 'Gatra Tiket',
            'category_id' => $category->id,
            'tone' => 'blue',
            'year' => 2026,
            'stack' => ['Vue 3', 'Laravel'],
        ]);
        $project->members()->attach($member, ['contribution' => 'Frontend']);

        $this->getJson('/api/projects')
            ->assertOk()
            ->assertJsonPath('data.0.slug', 'gatra-tiket')
            ->assertJsonPath('data.0.category', 'Web App')
            ->assertJsonPath('data.0.category_slug', 'web-app')
            ->assertJsonPath('data.0.tone', 'blue')
            ->assertJsonPath('data.0.featured', true)
            ->assertJsonPath('data.0.year', 2026)
            ->assertJsonPath('data.0.stack', ['Vue 3', 'Laravel'])
            ->assertJsonPath('data.0.members.0.slug', 'fathin')
            ->assertJsonPath('data.0.members.0.contribution', 'Frontend')
            ->assertJsonMissingPath('data.0.status')
            ->assertJsonMissingPath('data.0.seo_title');
    }

    public function test_filter_by_category_slug_or_name(): void
    {
        $web = Category::create(['name' => 'Web App']);
        $uiux = Category::create(['name' => 'UI/UX']);
        Project::factory()->create(['title' => 'Situs', 'category_id' => $web->id]);
        Project::factory()->create(['title' => 'Desain', 'category_id' => $uiux->id]);

        $this->getJson('/api/projects?category=web-app')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'Situs');

        $this->getJson('/api/projects?category='.urlencode('UI/UX'))
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'Desain');
    }

    public function test_filter_featured_only(): void
    {
        Project::factory()->featured()->create(['title' => 'Unggulan']);
        Project::factory()->create(['title' => 'Biasa']);
        Project::factory()->draft()->featured()->create(['title' => 'Draf unggulan']);

        $this->getJson('/api/projects?featured=1')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'Unggulan');
    }

    public function test_list_is_sorted_featured_then_newest(): void
    {
        Project::factory()->create(['title' => 'Lama', 'year' => 2024]);
        Project::factory()->create(['title' => 'Baru', 'year' => 2026]);
        Project::factory()->featured()->create(['title' => 'Unggulan', 'year' => 2023]);

        $titles = collect($this->getJson('/api/projects')->json('data'))->pluck('title')->all();

        $this->assertSame(['Unggulan', 'Baru', 'Lama'], $titles);
    }

    public function test_invalid_featured_filter_returns_422(): void
    {
        $this->getJson('/api/projects?featured=mungkin')
            ->assertUnprocessable()
            ->assertJsonValidationErrors('featured');
    }

    public function test_detail_returns_a_published_project(): void
    {
        $project = Project::factory()->create(['title' => 'Pantau Banjir', 'body' => 'Cerita proyek.']);

        $this->getJson("/api/projects/{$project->slug}")
            ->assertOk()
            ->assertJsonPath('data.title', 'Pantau Banjir')
            ->assertJsonPath('data.body', 'Cerita proyek.')
            ->assertJsonPath('data.members', []);
    }

    public function test_detail_sends_seo_for_the_browser_title(): void
    {
        $project = Project::factory()->create(['seo_title' => 'Peta banjir langsung', 'seo_description' => 'Pantau genangan.']);

        $this->getJson("/api/projects/{$project->slug}")
            ->assertOk()
            ->assertJsonPath('data.seo_title', 'Peta banjir langsung')
            ->assertJsonPath('data.seo_description', 'Pantau genangan.')
            ->assertJsonMissingPath('data.status');
    }

    public function test_detail_does_not_leak_drafts_or_archives(): void
    {
        $draft = Project::factory()->draft()->create();
        $archived = Project::factory()->archived()->create();
        $deleted = Project::factory()->create();
        $deleted->delete();

        foreach ([$draft, $archived, $deleted] as $project) {
            $this->getJson("/api/projects/{$project->slug}")
                ->assertNotFound()
                ->assertJsonPath('message', 'Proyek tidak ditemukan.');
        }

        $this->getJson('/api/projects/tidak-ada')->assertNotFound();
    }
}
