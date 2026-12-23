<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Member;
use App\Models\Message;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminDashboardApiTest extends TestCase
{
    use RefreshDatabase;

    private array $auth;

    protected function setUp(): void
    {
        parent::setUp();

        $token = User::factory()->create()->createToken('cms')->plainTextToken;
        $this->auth = ['Authorization' => "Bearer {$token}"];
    }

    public function test_dashboard_requires_token(): void
    {
        $this->getJson('/api/admin/dashboard')->assertUnauthorized();
    }

    public function test_dashboard_returns_aggregated_metrics_attention_and_activity(): void
    {
        $catWeb = Category::create(['name' => 'Web App', 'slug' => 'web-app']);
        $catMobile = Category::create(['name' => 'Mobile', 'slug' => 'mobile']);

        Member::factory()->count(2)->create(['is_available' => true]);
        Member::factory()->unavailable()->create();

        Project::factory()->featured()->create(['category_id' => $catWeb->id, 'status' => Project::STATUS_PUBLISHED]);
        Project::factory()->draft()->create(['category_id' => $catWeb->id]);
        Project::factory()->archived()->create(['category_id' => $catMobile->id]);

        Project::first()->reviews()->create(['kind' => 'publish']);
        $trashed = Project::factory()->draft()->create();
        $trashed->reviews()->create(['kind' => 'publish']);
        $trashed->delete();

        Message::factory()->count(2)->create(['status' => Message::STATUS_SENT]);
        Message::factory()->replied()->create();

        $this->getJson('/api/admin/dashboard', $this->auth)
            ->assertOk()
            ->assertJsonPath('data.members.total', 3)
            ->assertJsonPath('data.members.available', 2)
            ->assertJsonPath('data.members.busy', 1)
            ->assertJsonCount(3, 'data.members.items')
            ->assertJsonPath('data.projects.total', 3)
            ->assertJsonPath('data.projects.published', 1)
            ->assertJsonPath('data.projects.draft', 1)
            ->assertJsonPath('data.projects.archived', 1)
            ->assertJsonPath('data.projects.featured', 1)
            ->assertJsonPath('data.projects.by_category.0.name', 'Web App')
            ->assertJsonPath('data.projects.by_category.0.count', 2)
            ->assertJsonPath('data.messages.total', 3)
            ->assertJsonPath('data.messages.unread', 2)
            ->assertJsonPath('data.messages.replied', 1)
            ->assertJsonCount(3, 'data.messages.recent')
            ->assertJsonPath('data.attention.unread_messages', 2)
            ->assertJsonPath('data.attention.unreplied_messages', 2)
            ->assertJsonPath('data.attention.draft_projects', 1)
            ->assertJsonPath('data.attention.pending_reviews', 1)
            ->assertJsonPath('data.attention.busy_members', 1);
    }
}
