<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Galeri proyek: simpan, urutan, keterangan, validasi, cascade (E10-03). */
class ProjectGalleryApiTest extends TestCase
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
            'path' => "media/2026/12/{$name}.jpg",
            'original_name' => "{$name}.jpg",
            'mime_type' => 'image/jpeg',
            'size' => 1000,
            'alt_text' => $alt,
            'width' => 1200,
            'height' => 800,
        ]);
    }

    public function test_create_saves_the_gallery_in_array_order_with_captions(): void
    {
        $a = $this->media('a', 'Layar masuk');
        $b = $this->media('b');

        $response = $this->postJson('/api/admin/projects', [
            'title' => 'Gatra Tiket',
            'tone' => 'blue',
            'status' => 'published',
            'gallery' => [
                ['media_id' => $b->id, 'caption' => 'Dasbor panitia'],
                ['media_id' => $a->id, 'caption' => ''],
            ],
        ], $this->headers)->assertCreated();

        $response->assertJsonPath('data.gallery.0.id', $b->id)
            ->assertJsonPath('data.gallery.0.caption', 'Dasbor panitia')
            ->assertJsonPath('data.gallery.0.alt', 'Gatra Tiket')
            ->assertJsonPath('data.gallery.1.id', $a->id)
            ->assertJsonPath('data.gallery.1.caption', null)
            ->assertJsonPath('data.gallery.1.alt', 'Layar masuk')
            ->assertJsonPath('data.gallery.1.url', $a->url)
            ->assertJsonPath('data.gallery.1.width', 1200);

        // Detail publik juga membawa galeri; daftar publik tidak (supaya ringan).
        $this->getJson('/api/projects/gatra-tiket')->assertJsonCount(2, 'data.gallery');
        $this->getJson('/api/projects')->assertJsonMissingPath('data.0.gallery');
    }

    public function test_update_reorders_and_replaces_and_omitting_gallery_keeps_it(): void
    {
        [$a, $b, $c] = [$this->media('a'), $this->media('b'), $this->media('c')];
        $project = Project::factory()->create();
        $project->gallery()->attach([$a->id => ['sort_order' => 0], $b->id => ['sort_order' => 1]]);

        $this->patchJson("/api/admin/projects/{$project->id}", [
            'gallery' => [
                ['media_id' => $c->id, 'caption' => 'Baru'],
                ['media_id' => $a->id],
            ],
        ], $this->headers)
            ->assertOk()
            ->assertJsonPath('data.gallery.*.id', [$c->id, $a->id]);

        // PATCH tanpa `gallery` tidak menyentuh galeri.
        $this->patchJson("/api/admin/projects/{$project->id}", ['title' => 'Judul baru'], $this->headers)
            ->assertJsonCount(2, 'data.gallery');

        // Array kosong mengosongkan galeri, berkas Media tetap ada.
        $this->patchJson("/api/admin/projects/{$project->id}", ['gallery' => []], $this->headers)
            ->assertJsonCount(0, 'data.gallery');
        $this->assertSame(3, Media::count());
    }

    public function test_gallery_validation(): void
    {
        $a = $this->media('a');
        $project = Project::factory()->create();

        $this->patchJson("/api/admin/projects/{$project->id}", [
            'gallery' => [
                ['media_id' => 999],
                ['media_id' => $a->id, 'caption' => str_repeat('x', 161)],
                ['media_id' => $a->id],
                ['caption' => 'Tanpa gambar'],
            ],
        ], $this->headers)
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'gallery.0.media_id' => 'Gambar galeri tidak ditemukan.',
                'gallery.1.caption' => 'Keterangan gambar melebihi batas (maksimal 160).',
                'gallery.2.media_id' => 'Gambar galeri tidak boleh duplikat.',
                'gallery.3.media_id' => 'Gambar galeri wajib diisi.',
            ]);

        $many = collect(range(1, 21))->map(fn ($i) => ['media_id' => $this->media("m{$i}")->id])->all();
        $this->patchJson("/api/admin/projects/{$project->id}", ['gallery' => $many], $this->headers)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['gallery' => 'Galeri melebihi batas (maksimal 20).']);
    }

    public function test_deleted_media_leaves_the_gallery_and_soft_delete_keeps_it(): void
    {
        [$a, $b] = [$this->media('a'), $this->media('b')];
        $project = Project::factory()->create(['title' => 'Arsip Galeri']);
        $project->gallery()->attach([$a->id => ['sort_order' => 0], $b->id => ['sort_order' => 1]]);

        $this->deleteJson("/api/admin/media/{$a->id}", [], $this->headers)->assertConflict();
        $a->delete();
        $this->getJson('/api/projects/arsip-galeri')
            ->assertJsonCount(1, 'data.gallery')
            ->assertJsonPath('data.gallery.0.id', $b->id);

        // Hapus ke tempat sampah lalu pulihkan: galeri tetap utuh.
        $this->deleteJson("/api/admin/projects/{$project->id}", [], $this->headers)->assertNoContent();
        $this->assertDatabaseHas('project_media', ['project_id' => $project->id]);
        $this->postJson("/api/admin/trash/project/{$project->id}/restore", [], $this->headers)->assertOk();
        $this->getJson('/api/projects/arsip-galeri')->assertJsonCount(1, 'data.gallery');

        // Hapus permanen: baris galeri ikut terhapus, berkas Media tetap.
        $this->deleteJson("/api/admin/projects/{$project->id}", [], $this->headers);
        $this->deleteJson("/api/admin/trash/project/{$project->id}", [], $this->headers)->assertNoContent();
        $this->assertDatabaseMissing('project_media', ['project_id' => $project->id]);
        $this->assertDatabaseHas('media', ['id' => $b->id]);
    }

    public function test_gallery_is_eager_loaded(): void
    {
        $project = Project::factory()->create(['title' => 'Banyak Gambar']);
        foreach (range(1, 6) as $i) {
            $project->gallery()->attach($this->media("g{$i}")->id, ['sort_order' => $i]);
        }

        DB::enableQueryLog();
        $this->getJson('/api/projects/banyak-gambar')->assertJsonCount(6, 'data.gallery');
        $media = collect(DB::getQueryLog())->filter(fn ($q) => str_contains($q['query'], '"media"'));
        $this->assertCount(1, $media);
    }
}
