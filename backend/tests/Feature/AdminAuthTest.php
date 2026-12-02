<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminAuthTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        return User::factory()->create([
            'email' => 'admin@portofolio.test',
            'password' => 'rahasia123',
        ]);
    }

    public function test_login_with_valid_credentials_returns_token(): void
    {
        $admin = $this->admin();

        $this->postJson('/api/admin/login', [
            'email' => 'admin@portofolio.test',
            'password' => 'rahasia123',
        ])
            ->assertOk()
            ->assertJsonStructure(['token', 'expires_at', 'user' => ['id', 'name', 'email']])
            ->assertJsonPath('user.email', $admin->email)
            ->assertJsonMissingPath('user.password');

        $this->assertDatabaseCount('personal_access_tokens', 1);
    }

    public function test_login_with_wrong_password_returns_401(): void
    {
        $this->admin();

        $this->postJson('/api/admin/login', [
            'email' => 'admin@portofolio.test',
            'password' => 'salah',
        ])
            ->assertUnauthorized()
            ->assertJsonPath('message', 'Email atau kata sandi salah.');

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_login_with_unknown_email_returns_401(): void
    {
        $this->postJson('/api/admin/login', [
            'email' => 'tidak.ada@portofolio.test',
            'password' => 'apa-saja',
        ])->assertUnauthorized();
    }

    public function test_login_with_empty_fields_returns_422_per_field(): void
    {
        $this->postJson('/api/admin/login', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'email' => 'Email wajib diisi.',
                'password' => 'Kata sandi wajib diisi.',
            ]);
    }

    public function test_login_with_invalid_email_format_returns_422(): void
    {
        $this->postJson('/api/admin/login', ['email' => 'bukan-email', 'password' => 'x'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email' => 'Format email tidak valid.']);
    }

    public function test_me_without_token_returns_401(): void
    {
        $this->getJson('/api/admin/me')->assertUnauthorized();
    }

    public function test_me_with_token_returns_current_admin(): void
    {
        $admin = $this->admin();
        $token = $admin->createToken('cms')->plainTextToken;

        $this->withToken($token)
            ->getJson('/api/admin/me')
            ->assertOk()
            ->assertJsonPath('data.email', 'admin@portofolio.test');
    }

    public function test_logout_revokes_the_current_token(): void
    {
        $admin = $this->admin();
        $token = $admin->createToken('cms')->plainTextToken;

        $this->withToken($token)->postJson('/api/admin/logout')->assertNoContent();
        $this->assertDatabaseCount('personal_access_tokens', 0);

        // Lupakan user yang tersimpan di guard agar request berikutnya benar-benar memeriksa token.
        $this->app['auth']->forgetGuards();

        $this->withToken($token)->getJson('/api/admin/me')->assertUnauthorized();
    }

    public function test_logout_without_token_returns_401(): void
    {
        $this->postJson('/api/admin/logout')->assertUnauthorized();
    }

    public function test_expired_token_is_rejected(): void
    {
        $admin = $this->admin();
        $token = $admin->createToken('cms')->plainTextToken;

        $this->travel(config('sanctum.expiration') + 1)->minutes();

        $this->withToken($token)->getJson('/api/admin/me')->assertUnauthorized();
    }
}
