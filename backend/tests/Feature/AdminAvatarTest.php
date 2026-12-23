<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Avatar akun admin (E10-08). */
class AdminAvatarTest extends TestCase
{
    use RefreshDatabase;

    private function media(?string $alt = null): Media
    {
        return Media::create([
            'disk' => 'public',
            'path' => 'media/2026/12/avatar.jpg',
            'original_name' => 'avatar.jpg',
            'mime_type' => 'image/jpeg',
            'size' => 400,
            'alt_text' => $alt,
            'width' => 300,
            'height' => 300,
        ]);
    }

    private function login(User $user): array
    {
        return ['Authorization' => 'Bearer '.$user->createToken('cms')->plainTextToken];
    }

    public function test_me_and_login_include_the_avatar(): void
    {
        $media = $this->media();
        $user = User::factory()->create([
            'name' => 'Admin Portofolio',
            'email' => 'admin@contoh.test',
            'password' => 'rahasia123',
            'avatar_media_id' => $media->id,
        ]);

        $avatar = ['id' => $media->id, 'url' => $media->url, 'alt' => 'Admin Portofolio', 'width' => 300, 'height' => 300];
        $this->getJson('/api/admin/me', $this->login($user))
            ->assertOk()
            ->assertJsonPath('data.avatar', $avatar)
            ->assertJsonPath('data.avatar_media_id', $media->id);

        $this->postJson('/api/admin/login', ['email' => 'admin@contoh.test', 'password' => 'rahasia123'])
            ->assertOk()
            ->assertJsonPath('user.avatar.url', $media->url);
    }

    public function test_profile_update_sets_and_clears_the_avatar_and_name(): void
    {
        $user = User::factory()->create(['name' => 'Lama']);
        $headers = $this->login($user);
        $media = $this->media('Foto admin');

        $this->putJson('/api/admin/profile', ['avatar_media_id' => $media->id], $headers)
            ->assertOk()
            ->assertJsonPath('data.name', 'Lama')
            ->assertJsonPath('data.avatar.alt', 'Foto admin');

        $this->putJson('/api/admin/profile', ['name' => 'Baru'], $headers)
            ->assertOk()
            ->assertJsonPath('data.name', 'Baru')
            ->assertJsonPath('data.avatar.id', $media->id);

        $this->putJson('/api/admin/profile', ['avatar_media_id' => null], $headers)
            ->assertOk()
            ->assertJsonPath('data.avatar', null);
    }

    public function test_profile_validation_and_auth(): void
    {
        $this->putJson('/api/admin/profile', ['name' => 'X'])->assertUnauthorized();

        $headers = $this->login(User::factory()->create());
        $this->putJson('/api/admin/profile', ['name' => '', 'avatar_media_id' => 9999], $headers)
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'name' => 'Nama wajib diisi.',
                'avatar_media_id' => 'Avatar tidak ditemukan.',
            ]);
    }

    public function test_deleted_media_gives_a_null_avatar(): void
    {
        $media = $this->media();
        $user = User::factory()->create(['avatar_media_id' => $media->id]);
        $headers = $this->login($user);

        // Media yang masih dipakai ditolak; bila barisnya hilang, avatar tetap aman (null).
        $this->deleteJson("/api/admin/media/{$media->id}", [], $headers)->assertConflict();
        $media->delete();
        $this->getJson('/api/admin/me', $headers)->assertJsonPath('data.avatar', null);
    }
}
