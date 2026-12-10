<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Media;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Kelola kategori proyek beserta ikon (E10-07). */
class AdminCategoryApiTest extends TestCase
{
    use RefreshDatabase;

    private array $headers;

    protected function setUp(): void
    {
        parent::setUp();
        $user = User::factory()->create();
        $this->headers = ['Authorization' => 'Bearer '.$user->createToken('cms')->plainTextToken];
    }

    private function media(string $name, ?string $alt = null): Media
    {
        return Media::create([
            'disk' => 'public',
            'path' => "media/2026/12/{$name}.png",
            'original_name' => "{$name}.png",
            'mime_type' => 'image/png',
            'size' => 300,
            'alt_text' => $alt,
            'width' => 128,
            'height' => 128,
        ]);
    }

    public function test_routes_require_a_session(): void
    {
        $this->getJson('/api/admin/categories')->assertUnauthorized();
        $this->postJson('/api/admin/categories', ['name' => 'X'])->assertUnauthorized();
    }

    public function test_index_lists_categories_in_order_with_icon_and_project_count(): void
    {
        $icon = $this->media('web');
        $web = Category::create(['name' => 'Web App', 'sort_order' => 2, 'icon_media_id' => $icon->id]);
        $ui = Category::create(['name' => 'UI/UX', 'sort_order' => 1]);
        Project::factory()->count(2)->create(['category_id' => $web->id]);
        Project::factory()->create(['category_id' => $web->id])->delete();

        $this->getJson('/api/admin/categories', $this->headers)
            ->assertOk()
            ->assertJsonPath('data.0.name', 'UI/UX')
            ->assertJsonPath('data.0.icon', null)
            ->assertJsonPath('data.0.project_count', 0)
            ->assertJsonPath('data.1.slug', 'web-app')
            ->assertJsonPath('data.1.project_count', 2)
            ->assertJsonPath('data.1.icon', [
                'id' => $icon->id,
                'url' => $icon->url,
                'alt' => 'Web App',
                'width' => 128,
                'height' => 128,
            ]);
        $this->assertSame($ui->id, Category::ordered()->first()->id);
    }

    public function test_store_update_and_validation(): void
    {
        $icon = $this->media('mobile', 'Ikon ponsel');
        $created = $this->postJson('/api/admin/categories', [
            'name' => 'Mobile',
            'icon_media_id' => $icon->id,
        ], $this->headers)
            ->assertCreated()
            ->assertJsonPath('data.slug', 'mobile')
            ->assertJsonPath('data.icon.alt', 'Ikon ponsel')
            ->assertJsonPath('data.project_count', 0);
        $id = $created->json('data.id');

        $this->patchJson("/api/admin/categories/{$id}", ['name' => 'Aplikasi Mobile', 'icon_media_id' => null], $this->headers)
            ->assertOk()
            ->assertJsonPath('data.name', 'Aplikasi Mobile')
            ->assertJsonPath('data.slug', 'mobile')
            ->assertJsonPath('data.icon', null);

        $this->postJson('/api/admin/categories', ['name' => 'Aplikasi Mobile', 'icon_media_id' => 9999], $this->headers)
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'name' => 'Nama kategori sudah dipakai.',
                'icon_media_id' => 'Ikon tidak ditemukan.',
            ]);
        $this->postJson('/api/admin/categories', ['name' => str_repeat('a', 61)], $this->headers)
            ->assertJsonValidationErrors(['name' => 'Nama kategori maksimal 60 karakter.']);
        $this->postJson('/api/admin/categories', [], $this->headers)
            ->assertJsonValidationErrors(['name' => 'Nama kategori wajib diisi.']);

        // Nama sendiri boleh dipakai ulang saat ubah.
        $this->patchJson("/api/admin/categories/{$id}", ['name' => 'Aplikasi Mobile'], $this->headers)->assertOk();
        $this->patchJson('/api/admin/categories/9999', ['name' => 'X'], $this->headers)
            ->assertNotFound()
            ->assertJsonPath('message', 'Kategori tidak ditemukan.');
    }

    public function test_destroy_keeps_projects_without_a_category(): void
    {
        $category = Category::create(['name' => 'Arsip']);
        $project = Project::factory()->create(['category_id' => $category->id, 'title' => 'Tetap Ada']);

        $this->deleteJson("/api/admin/categories/{$category->id}", [], $this->headers)->assertNoContent();
        $this->assertDatabaseMissing('categories', ['id' => $category->id]);
        $this->assertNull($project->fresh()->category_id);
        $this->getJson('/api/projects/tetap-ada')->assertOk()->assertJsonPath('data.category', null);
        $this->deleteJson("/api/admin/categories/{$category->id}", [], $this->headers)->assertNotFound();
    }

    public function test_projects_carry_the_category_icon_and_deleted_media_gives_null(): void
    {
        $icon = $this->media('ikon', 'Ikon web');
        $category = Category::create(['name' => 'Web App', 'icon_media_id' => $icon->id]);
        Project::factory()->create(['category_id' => $category->id, 'title' => 'Gatra']);
        Project::factory()->create(['title' => 'Tanpa Kategori']);

        $this->getJson('/api/projects?category=web-app')
            ->assertJsonPath('data.0.category_icon.url', $icon->url)
            ->assertJsonPath('data.0.category_icon.alt', 'Ikon web');
        $this->getJson('/api/projects/tanpa-kategori')->assertJsonPath('data.category_icon', null);

        $icon->delete();
        $this->getJson('/api/projects/gatra')->assertJsonPath('data.category_icon', null);
    }

    public function test_icons_are_eager_loaded(): void
    {
        foreach (range(1, 4) as $i) {
            $category = Category::create(['name' => "Kategori {$i}", 'icon_media_id' => $this->media("i{$i}")->id]);
            Project::factory()->create(['category_id' => $category->id]);
        }

        DB::enableQueryLog();
        $this->getJson('/api/projects')->assertJsonCount(4, 'data');
        $this->getJson('/api/admin/categories', $this->headers)->assertJsonCount(4, 'data');
        $media = collect(DB::getQueryLog())->filter(fn ($q) => str_contains($q['query'], 'from "media"'));
        $this->assertCount(2, $media);
    }
}
