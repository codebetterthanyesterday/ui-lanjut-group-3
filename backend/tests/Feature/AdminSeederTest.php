<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\AdminSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AdminSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_seeder_creates_one_admin_account(): void
    {
        $this->seed(AdminSeeder::class);
        $this->seed(AdminSeeder::class);

        $this->assertSame(1, User::count());

        $admin = User::first();
        $this->assertSame(env('ADMIN_EMAIL', 'admin@portofolio.test'), $admin->email);
        $this->assertTrue(Hash::check(env('ADMIN_PASSWORD', 'password'), $admin->password));
    }

    public function test_admin_can_receive_sanctum_token(): void
    {
        $this->seed(AdminSeeder::class);

        $token = User::first()->createToken('cms')->plainTextToken;

        $this->assertNotEmpty($token);
        $this->assertDatabaseCount('personal_access_tokens', 1);
    }
}
