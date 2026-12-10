<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Gambar hero Beranda opsional (E10-05). */
class HeroImageContentTest extends TestCase
{
    use RefreshDatabase;

    private function headers(): array
    {
        $user = User::factory()->create();

        return ['Authorization' => 'Bearer '.$user->createToken('cms')->plainTextToken];
    }

    public function test_home_hero_accepts_an_optional_image(): void
    {
        $headers = $this->headers();

        $this->putJson('/api/admin/pages/home', ['content' => ['hero' => [
            'image' => ['url' => '/storage/media/hero.jpg', 'alt' => 'Tim sedang berdiskusi'],
        ]]], $headers)
            ->assertOk()
            ->assertJsonPath('data.draft.hero.image.url', '/storage/media/hero.jpg');

        $this->putJson('/api/admin/pages/home', ['content' => ['hero' => [
            'image' => ['url' => '', 'alt' => ''],
        ]]], $headers)->assertOk();
    }

    public function test_hero_image_is_validated_like_other_images(): void
    {
        $this->putJson('/api/admin/pages/home', ['content' => ['hero' => [
            'image' => ['url' => '//situs-lain.test/a.jpg', 'alt' => str_repeat('a', 201)],
        ]]], $this->headers())
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['hero.image.url', 'hero.image.alt']);
    }
}
