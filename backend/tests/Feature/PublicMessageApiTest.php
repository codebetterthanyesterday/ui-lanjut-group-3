<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Models\Message;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PublicMessageApiTest extends TestCase
{
    use RefreshDatabase;

    private function validPayload(array $overrides = []): array
    {
        return [
            'name' => 'Laras Wijaya',
            'email' => 'laras@kopinusa.id',
            'phone' => '0812 3456 7890',
            'need' => 'Website',
            'body' => 'Halo, kami butuh website katalog untuk tiga cabang kedai kopi kami.',
            ...$overrides,
        ];
    }

    public function test_visitor_can_send_message_to_team_and_get_reference(): void
    {
        $response = $this->postJson('/api/messages', $this->validPayload())
            ->assertCreated()
            ->assertJsonPath('data.need', 'Website')
            ->assertJsonPath('data.status', 'sent')
            ->assertJsonPath('data.to_member_id', null)
            ->assertJsonPath('data.to_member', null);

        $ref = $response->json('data.reference');
        $this->assertMatchesRegularExpression('/^MSG-\d{2}-[A-HJKMNP-Z2-9]{6}$/', $ref);
        $this->assertDatabaseHas('messages', [
            'reference' => $ref,
            'name' => 'Laras Wijaya',
            'email' => 'laras@kopinusa.id',
            'phone' => '081234567890',
            'status' => 'sent',
        ]);
    }

    public function test_public_ticket_hides_sender_contact_and_reference_is_not_sequential(): void
    {
        $first = $this->postJson('/api/messages', $this->validPayload())->assertCreated();
        $second = $this->postJson('/api/messages', $this->validPayload())->assertCreated();
        $ticket = $this->getJson('/api/messages/'.$first->json('data.reference'))
            ->assertOk()
            ->assertJsonPath('data.need', 'Website');

        foreach ([$first, $ticket] as $response) {
            foreach (['name', 'email', 'phone'] as $key) {
                $response->assertJsonMissingPath("data.$key");
            }
        }
        $code = fn ($response) => substr($response->json('data.reference'), 7);
        $this->assertNotSame($code($first), $code($second));
        $this->getJson('/api/messages/MSG-'.now()->format('y').'-0001')->assertNotFound();
    }

    public function test_ticket_lookup_is_rate_limited_without_blocking_new_messages(): void
    {
        for ($i = 0; $i < 60; $i++) {
            $this->getJson('/api/messages/MSG-26-TEBAK2')->assertNotFound();
        }

        $this->getJson('/api/messages/MSG-26-TEBAK2')->assertTooManyRequests();
        $this->postJson('/api/messages', $this->validPayload())->assertCreated();
    }

    public function test_visitor_can_send_message_to_specific_member(): void
    {
        $member = Member::factory()->create(['name' => 'Rizki', 'slug' => 'rizki']);

        $this->postJson('/api/messages', $this->validPayload(['to_member_id' => $member->id]))
            ->assertCreated()
            ->assertJsonPath('data.to_member_id', $member->id)
            ->assertJsonPath('data.to_member.slug', 'rizki')
            ->assertJsonPath('data.to_member.name', 'Rizki');
    }

    public function test_store_validates_fields_with_indonesian_messages(): void
    {
        $this->postJson('/api/messages', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'email', 'phone', 'need', 'body'])
            ->assertJsonPath('errors.name.0', 'Nama wajib diisi.')
            ->assertJsonPath('errors.email.0', 'Email wajib diisi.')
            ->assertJsonPath('errors.phone.0', 'Nomor HP wajib diisi.')
            ->assertJsonPath('errors.need.0', 'Pilih salah satu kebutuhan.')
            ->assertJsonPath('errors.body.0', 'Ceritakan sedikit kebutuhanmu.');
    }

    public function test_store_rejects_invalid_phone_short_body_and_deleted_member(): void
    {
        $deleted = Member::factory()->create();
        $deleted->delete();

        $this->postJson('/api/messages', $this->validPayload([
            'to_member_id' => $deleted->id,
            'email' => 'bukan-email',
            'phone' => '12345',
            'need' => 'Desain Cetak',
            'body' => 'Terlalu pendek',
        ]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['to_member_id', 'email', 'phone', 'need', 'body']);
    }

    public function test_store_rejects_member_who_is_not_available(): void
    {
        $member = Member::factory()->create(['slug' => 'yudi', 'is_available' => false]);

        foreach ([['to_member_id' => $member->id], ['to' => 'yudi']] as $target) {
            $this->postJson('/api/messages', $this->validPayload($target))
                ->assertUnprocessable()
                ->assertJsonPath(
                    'errors.to_member_id.0',
                    'Anggota ini sedang tidak menerima proyek. Pilih anggota lain atau kirim ke tim.',
                );
        }
        $this->assertDatabaseCount('messages', 0);
    }

    public function test_visitor_can_lookup_message_by_reference(): void
    {
        $member = Member::factory()->create(['name' => 'Rizki', 'slug' => 'rizki']);
        $message = Message::factory()->replied('Siap, mari diskusi besok.')->create([
            'reference' => 'MSG-26-0412',
            'to_member_id' => $member->id,
        ]);

        $this->getJson('/api/messages/msg-26-0412')
            ->assertOk()
            ->assertJsonPath('data.id', $message->id)
            ->assertJsonPath('data.reference', 'MSG-26-0412')
            ->assertJsonPath('data.status', 'replied')
            ->assertJsonPath('data.reply', 'Siap, mari diskusi besok.')
            ->assertJsonPath('data.to_member.slug', 'rizki');
    }

    public function test_lookup_unknown_or_trashed_reference_returns_404(): void
    {
        $trashed = Message::factory()->create(['reference' => 'MSG-26-0999']);
        $trashed->delete();

        $this->getJson('/api/messages/MSG-26-0000')->assertNotFound();
        $this->getJson('/api/messages/MSG-26-0999')->assertNotFound();
    }
}
