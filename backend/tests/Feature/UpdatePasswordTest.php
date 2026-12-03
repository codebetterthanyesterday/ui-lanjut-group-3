<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class UpdatePasswordTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private string $token;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::factory()->create([
            'email' => 'admin@portofolio.test',
            'password' => 'sandi-lama-123',
        ]);
        $this->token = $this->admin->createToken('cms')->plainTextToken;
    }

    private function changePassword(array $data)
    {
        return $this->withToken($this->token)->putJson('/api/admin/password', $data);
    }

    public function test_password_is_changed_and_new_password_can_log_in(): void
    {
        $this->changePassword([
            'current_password' => 'sandi-lama-123',
            'password' => 'sandi-baru-456',
            'password_confirmation' => 'sandi-baru-456',
        ])->assertOk()->assertJsonPath('message', 'Kata sandi berhasil diganti.');

        $this->assertTrue(Hash::check('sandi-baru-456', $this->admin->fresh()->password));

        $this->postJson('/api/admin/login', [
            'email' => 'admin@portofolio.test',
            'password' => 'sandi-baru-456',
        ])->assertOk()->assertJsonStructure(['token']);

        $this->postJson('/api/admin/login', [
            'email' => 'admin@portofolio.test',
            'password' => 'sandi-lama-123',
        ])->assertUnauthorized();
    }

    public function test_other_sessions_are_revoked_but_current_one_stays(): void
    {
        $this->admin->createToken('laptop-lain');
        $this->assertDatabaseCount('personal_access_tokens', 2);

        $this->changePassword([
            'current_password' => 'sandi-lama-123',
            'password' => 'sandi-baru-456',
            'password_confirmation' => 'sandi-baru-456',
        ])->assertOk();

        $this->assertDatabaseCount('personal_access_tokens', 1);

        $this->app['auth']->forgetGuards();
        $this->withToken($this->token)->getJson('/api/admin/me')->assertOk();
    }

    public function test_wrong_current_password_returns_422(): void
    {
        $this->changePassword([
            'current_password' => 'tebak-tebakan',
            'password' => 'sandi-baru-456',
            'password_confirmation' => 'sandi-baru-456',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['current_password' => 'Kata sandi lama tidak cocok.']);

        $this->assertTrue(Hash::check('sandi-lama-123', $this->admin->fresh()->password));
    }

    public function test_empty_fields_return_422_per_field(): void
    {
        $this->changePassword([])
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'current_password' => 'Kata sandi lama wajib diisi.',
                'password' => 'Kata sandi baru wajib diisi.',
            ]);
    }

    public function test_confirmation_must_match(): void
    {
        $this->changePassword([
            'current_password' => 'sandi-lama-123',
            'password' => 'sandi-baru-456',
            'password_confirmation' => 'beda-sendiri',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['password' => 'Konfirmasi kata sandi tidak sama.']);
    }

    public function test_new_password_must_be_at_least_8_characters(): void
    {
        $this->changePassword([
            'current_password' => 'sandi-lama-123',
            'password' => 'pendek',
            'password_confirmation' => 'pendek',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['password' => 'Kata sandi baru minimal 8 karakter.']);
    }

    public function test_new_password_must_differ_from_current(): void
    {
        $this->changePassword([
            'current_password' => 'sandi-lama-123',
            'password' => 'sandi-lama-123',
            'password_confirmation' => 'sandi-lama-123',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['password' => 'Kata sandi baru harus berbeda dari yang lama.']);
    }

    public function test_requires_token(): void
    {
        $this->putJson('/api/admin/password', [])->assertUnauthorized();
    }
}
