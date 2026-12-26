<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Models\Message;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminMessageApiTest extends TestCase
{
    use RefreshDatabase;

    private array $auth;

    protected function setUp(): void
    {
        parent::setUp();

        $token = User::factory()->create()->createToken('cms')->plainTextToken;
        $this->auth = ['Authorization' => "Bearer {$token}"];
    }

    public function test_all_admin_message_endpoints_require_token(): void
    {
        $message = Message::factory()->create();

        $this->getJson('/api/admin/messages')->assertUnauthorized();
        $this->getJson("/api/admin/messages/{$message->id}")->assertUnauthorized();
        $this->postJson("/api/admin/messages/{$message->id}/reply", ['reply' => 'Halo terima kasih.'])->assertUnauthorized();
        $this->patchJson("/api/admin/messages/{$message->id}/status", ['status' => 'read'])->assertUnauthorized();
        $this->deleteJson("/api/admin/messages/{$message->id}")->assertUnauthorized();
    }

    public function test_index_filters_by_status_search_and_returns_counts(): void
    {
        $member = Member::factory()->create(['name' => 'Rizki']);
        Message::factory()->create(['name' => 'Laras Wijaya', 'status' => 'sent', 'to_member_id' => null]);
        Message::factory()->read()->create(['name' => 'Andre Halim', 'to_member_id' => $member->id]);
        Message::factory()->replied()->create(['name' => 'Budi Santoso']);

        $this->getJson('/api/admin/messages', $this->auth)
            ->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonPath('counts.all', 3)
            ->assertJsonPath('counts.sent', 1)
            ->assertJsonPath('counts.read', 1)
            ->assertJsonPath('counts.replied', 1);

        $this->getJson('/api/admin/messages?status=sent', $this->auth)
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Laras Wijaya');

        $this->getJson('/api/admin/messages?search=Halim', $this->auth)
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.to_member.name', 'Rizki');
    }

    public function test_show_returns_message_detail(): void
    {
        $message = Message::factory()->create(['name' => 'Dina Putri']);

        $this->getJson("/api/admin/messages/{$message->id}", $this->auth)
            ->assertOk()
            ->assertJsonPath('data.name', 'Dina Putri');
    }

    public function test_update_status_marks_read_and_unread(): void
    {
        $message = Message::factory()->create(['status' => 'sent']);

        $this->patchJson("/api/admin/messages/{$message->id}/status", ['status' => 'read'], $this->auth)
            ->assertOk()
            ->assertJsonPath('data.status', 'read');

        $this->assertNotNull($message->fresh()->read_at);

        $this->patchJson("/api/admin/messages/{$message->id}/status", ['status' => 'sent'], $this->auth)
            ->assertOk()
            ->assertJsonPath('data.status', 'sent');

        $this->assertNull($message->fresh()->read_at);

        $this->patchJson("/api/admin/messages/{$message->id}/status", ['status' => 'invalid'], $this->auth)
            ->assertUnprocessable()
            ->assertJsonValidationErrors('status');
    }

    public function test_reply_sets_status_replied_and_validates_min_length(): void
    {
        $message = Message::factory()->create(['status' => 'sent']);

        $this->postJson("/api/admin/messages/{$message->id}/reply", ['reply' => 'Ok'], $this->auth)
            ->assertUnprocessable()
            ->assertJsonValidationErrors('reply')
            ->assertJsonPath('errors.reply.0', 'Balasan minimal 5 karakter.');

        $this->postJson("/api/admin/messages/{$message->id}/reply", [
            'reply' => 'Halo, kami siap berdiskusi minggu ini.',
        ], $this->auth)
            ->assertOk()
            ->assertJsonPath('data.status', 'replied')
            ->assertJsonPath('data.reply', 'Halo, kami siap berdiskusi minggu ini.');

        $this->assertNotNull($message->fresh()->replied_at);
        $this->assertNotNull($message->fresh()->read_at);
    }

    public function test_replied_message_rejects_second_reply_and_status_change(): void
    {
        $message = Message::factory()->replied()->create(['reply' => 'Balasan pertama.']);

        $this->postJson("/api/admin/messages/{$message->id}/reply", ['reply' => 'Balasan kedua.'], $this->auth)
            ->assertConflict()
            ->assertJsonPath('message', 'Pesan ini sudah dibalas. Muat ulang untuk melihat balasannya.');

        foreach (['sent', 'read'] as $status) {
            $this->patchJson("/api/admin/messages/{$message->id}/status", ['status' => $status], $this->auth)
                ->assertConflict();
        }

        $this->assertSame('Balasan pertama.', $message->fresh()->reply);
        $this->assertSame('replied', $message->fresh()->status);
    }

    public function test_destroy_soft_deletes_message(): void
    {
        $message = Message::factory()->create();

        $this->deleteJson("/api/admin/messages/{$message->id}", [], $this->auth)
            ->assertNoContent();

        $this->assertSoftDeleted($message);
        $this->getJson("/api/admin/messages/{$message->id}", $this->auth)->assertNotFound();
    }
}
