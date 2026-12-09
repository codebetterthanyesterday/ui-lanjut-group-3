<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Models\Message;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminTrashApiTest extends TestCase
{
    use RefreshDatabase;

    private array $auth;

    protected function setUp(): void
    {
        parent::setUp();

        $token = User::factory()->create()->createToken('cms')->plainTextToken;
        $this->auth = ['Authorization' => "Bearer {$token}"];
    }

    public function test_trash_endpoints_require_token(): void
    {
        $this->getJson('/api/admin/trash')->assertUnauthorized();
        $this->postJson('/api/admin/trash/message/1/restore')->assertUnauthorized();
        $this->deleteJson('/api/admin/trash/message/1')->assertUnauthorized();
    }

    public function test_trash_lists_restores_and_force_deletes_soft_deleted_items(): void
    {
        $message = Message::factory()->create(['name' => 'Pengirim Dihapus']);
        $project = Project::factory()->create(['title' => 'Proyek Dihapus']);
        $member = Member::factory()->create(['name' => 'Anggota Dihapus']);

        $message->delete();
        $project->delete();
        $member->delete();

        $this->getJson('/api/admin/trash', $this->auth)
            ->assertOk()
            ->assertJsonPath('counts.all', 3)
            ->assertJsonPath('counts.message', 1)
            ->assertJsonPath('counts.project', 1)
            ->assertJsonPath('counts.member', 1);

        $this->postJson("/api/admin/trash/message/{$message->id}/restore", [], $this->auth)
            ->assertOk()
            ->assertJsonPath('data.type', 'message');

        $this->assertNotSoftDeleted($message);

        $this->deleteJson("/api/admin/trash/project/{$project->id}", [], $this->auth)
            ->assertNoContent();

        $this->assertDatabaseMissing('projects', ['id' => $project->id]);

        $this->getJson('/api/admin/trash?type=member', $this->auth)
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'Anggota Dihapus');
    }
}
