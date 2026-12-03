<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Member;
use App\Models\Project;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProjectSchemaTest extends TestCase
{
    use RefreshDatabase;

    public function test_full_seed_links_projects_to_members_and_can_run_twice(): void
    {
        $this->seed();
        $this->seed();

        $rows = require database_path('seeders/data/projects.php');
        $this->assertSame(count($rows), Project::count());
        $this->assertSame(collect($rows)->pluck('category')->unique()->count(), Category::count());

        $first = Project::where('slug', $rows[0]['slug'])->first();
        $this->assertSame(array_keys($rows[0]['members']), $first->members->pluck('slug')->all());
        $this->assertSame(array_values($rows[0]['members'])[0], $first->members->first()->pivot->contribution);
        $this->assertTrue($first->members->first()->projects->contains($first));
    }

    public function test_slug_is_generated_from_title(): void
    {
        $project = Project::factory()->create(['title' => 'Kasir Kopi Kala']);

        $this->assertSame('kasir-kopi-kala', $project->slug);
    }

    public function test_published_at_is_set_on_first_publish_only(): void
    {
        $project = Project::factory()->draft()->create();
        $this->assertNull($project->published_at);

        $project->update(['status' => Project::STATUS_PUBLISHED]);
        $firstPublish = $project->published_at;
        $this->assertNotNull($firstPublish);

        $this->travel(1)->days();
        $project->update(['status' => Project::STATUS_ARCHIVED]);
        $project->update(['status' => Project::STATUS_PUBLISHED]);
        $this->assertTrue($firstPublish->equalTo($project->fresh()->published_at));
    }

    public function test_published_scope_hides_drafts_and_archives(): void
    {
        Project::factory()->create(['title' => 'Terbit']);
        Project::factory()->draft()->create();
        Project::factory()->archived()->create();

        $this->assertSame(['Terbit'], Project::published()->pluck('title')->all());
    }

    public function test_ordered_scope_puts_featured_then_newest_first(): void
    {
        Project::factory()->create(['title' => 'Lama', 'year' => 2024]);
        Project::factory()->create(['title' => 'Baru', 'year' => 2026]);
        Project::factory()->featured()->create(['title' => 'Unggulan', 'year' => 2023]);

        $this->assertSame(['Unggulan', 'Baru', 'Lama'], Project::ordered()->pluck('title')->all());
    }

    public function test_deleting_a_category_keeps_its_projects(): void
    {
        $category = Category::create(['name' => 'Web App']);
        $project = Project::factory()->create(['category_id' => $category->id]);

        $category->delete();

        $this->assertNull($project->fresh()->category_id);
    }

    public function test_force_deleting_a_member_detaches_projects(): void
    {
        $member = Member::factory()->create();
        $project = Project::factory()->create();
        $project->members()->attach($member, ['contribution' => 'Frontend']);

        $member->forceDelete();

        $this->assertDatabaseCount('project_member', 0);
        $this->assertDatabaseHas('projects', ['id' => $project->id]);
    }
}
