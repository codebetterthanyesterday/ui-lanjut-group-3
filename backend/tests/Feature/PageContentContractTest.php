<?php

namespace Tests\Feature;

use App\Models\PageContent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * Kontrak dengan frontend (E9-17): nilai bawaan di frontend/src/content/*.js
 * (disalin ke tests/Fixtures/page-defaults.json oleh contract.spec.js di Vitest)
 * harus lolos validasi PageContentRules dan kembali utuh lewat API publik.
 */
class PageContentContractTest extends TestCase
{
    use RefreshDatabase;

    /** @return array<string, array{string, array}> */
    public static function frontendDefaults(): array
    {
        $json = json_decode(file_get_contents(__DIR__.'/../Fixtures/page-defaults.json'), true);

        $cases = [];
        foreach ($json as $key => $content) {
            $cases[$key] = [$key, $content];
        }

        return $cases;
    }

    public function test_fixture_covers_every_backend_page(): void
    {
        $this->assertEqualsCanonicalizing(
            PageContent::KEYS,
            array_keys(self::frontendDefaults()),
        );
    }

    #[DataProvider('frontendDefaults')]
    public function test_frontend_defaults_pass_validation_and_round_trip(string $key, array $content): void
    {
        $token = User::factory()->create()->createToken('cms')->plainTextToken;
        $headers = ['Authorization' => "Bearer {$token}"];

        $this->putJson("/api/admin/pages/{$key}", ['content' => $content], $headers)
            ->assertOk();
        $this->postJson("/api/admin/pages/{$key}/publish", [], $headers)->assertOk();

        $public = $this->getJson("/api/pages/{$key}")->assertOk()->json('data.content');
        $this->assertEquals($this->normalize($content), $this->normalize($public));
    }

    /** Laravel mengubah string kosong menjadi null (ConvertEmptyStringsToNull). */
    private function normalize(mixed $value): mixed
    {
        if (is_array($value)) {
            return array_map(fn ($item) => $this->normalize($item), $value);
        }

        return $value === '' ? null : $value;
    }
}
