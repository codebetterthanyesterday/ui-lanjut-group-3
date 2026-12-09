<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\Member;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminMediaApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_tamu_tidak_dapat_mengakses_api_media(): void
    {
        $this->getJson('/api/admin/media')->assertUnauthorized();
        $this->postJson('/api/admin/media')->assertUnauthorized();
    }

    public function test_admin_dapat_mengunggah_dan_melihat_daftar_media(): void
    {
        Storage::fake('public');
        Sanctum::actingAs(User::factory()->create());

        $file = UploadedFile::fake()->image('cover.png', 800, 600);

        $response = $this->post('/api/admin/media', [
            'file' => $file,
            'alt_text' => 'Sampul proyek utama',
        ], ['Accept' => 'application/json']);

        $response->assertCreated()
            ->assertJsonPath('data.original_name', 'cover.png')
            ->assertJsonPath('data.alt_text', 'Sampul proyek utama')
            ->assertJsonPath('data.width', 800)
            ->assertJsonPath('data.height', 600);

        $path = $response->json('data.path');
        Storage::disk('public')->assertExists($path);

        $this->getJson('/api/admin/media')
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_validasi_format_dan_ukuran_media_maksimal_2mb(): void
    {
        Storage::fake('public');
        Sanctum::actingAs(User::factory()->create());

        $this->post('/api/admin/media', [], ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('file');

        $invalidFile = UploadedFile::fake()->create('dokumen.pdf', 100, 'application/pdf');
        $this->post('/api/admin/media', ['file' => $invalidFile], ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('file');

        $oversized = UploadedFile::fake()->image('besar.jpg')->size(2500);
        $this->post('/api/admin/media', ['file' => $oversized], ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('file');
    }

    public function test_hapus_media_menghapus_berkas_dan_mengosongkan_foreign_key(): void
    {
        Storage::fake('public');
        Sanctum::actingAs(User::factory()->create());

        $storedPath = UploadedFile::fake()->image('foto.webp')->store('media/2026/12', 'public');
        $media = Media::create([
            'disk' => 'public',
            'path' => $storedPath,
            'original_name' => 'foto.webp',
            'mime_type' => 'image/webp',
            'size' => 1024,
            'alt_text' => 'Foto anggota',
        ]);

        $member = Member::create([
            'name' => 'Deopatria',
            'role' => 'Frontend',
            'role_key' => 'frontend',
            'photo_media_id' => $media->id,
        ]);

        $project = Project::create([
            'title' => 'Portofolio Tim',
            'cover_media_id' => $media->id,
        ]);

        $this->deleteJson("/api/admin/media/{$media->id}")
            ->assertNoContent();

        Storage::disk('public')->assertMissing($storedPath);
        $this->assertDatabaseMissing('media', ['id' => $media->id]);
        $this->assertNull($member->fresh()->photo_media_id);
        $this->assertNull($project->fresh()->cover_media_id);
    }
}
