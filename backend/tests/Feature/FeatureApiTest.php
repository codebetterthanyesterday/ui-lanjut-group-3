<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FeatureApiTest extends TestCase
{
    use RefreshDatabase;

    private function headers(?User $user = null): array
    {
        $token = ($user ?? User::factory()->create())->createToken('cms')->plainTextToken;

        return ['Authorization' => "Bearer {$token}"];
    }

    public function test_presentation_is_disabled_by_default(): void
    {
        $this->getJson('/api/features')
            ->assertOk()
            ->assertExactJson(['data' => ['presentation' => false]]);
    }

    public function test_admin_can_enable_and_disable_a_feature(): void
    {
        $headers = $this->headers();

        foreach ([true, false] as $enabled) {
            $this->putJson('/api/admin/features', ['presentation' => $enabled], $headers)
                ->assertOk()
                ->assertExactJson(['data' => ['presentation' => $enabled]]);

            $this->getJson('/api/features')->assertExactJson(['data' => ['presentation' => $enabled]]);
        }

        $this->assertDatabaseCount('features', 1);
    }

    public function test_guest_cannot_change_features(): void
    {
        $this->putJson('/api/admin/features', ['presentation' => true])->assertUnauthorized();

        $this->assertDatabaseCount('features', 0);
    }

    public function test_member_cannot_change_features(): void
    {
        $user = User::factory()->create(['role' => 'member']);
        Member::factory()->create(['user_id' => $user->id]);

        $this->putJson('/api/admin/features', ['presentation' => true], $this->headers($user))
            ->assertForbidden();

        $this->assertDatabaseCount('features', 0);
    }

    public function test_invalid_values_and_unknown_features_are_rejected(): void
    {
        $headers = $this->headers();

        $this->putJson('/api/admin/features', ['presentation' => 'mungkin'], $headers)
            ->assertUnprocessable()
            ->assertJsonValidationErrors('presentation');
        $this->putJson('/api/admin/features', ['lainnya' => true], $headers)
            ->assertUnprocessable();

        $this->assertDatabaseCount('features', 0);
    }
}
