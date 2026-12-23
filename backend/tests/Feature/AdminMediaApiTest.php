<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\Member;
use App\Models\PageContent;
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

    /** @param array<string, mixed> $attributes */
    private function media(array $attributes = []): Media
    {
        $path = UploadedFile::fake()->image('foto.webp')->store('media/2026/12', 'public');

        return Media::create($attributes + [
            'disk' => 'public',
            'path' => $path,
            'original_name' => 'foto.webp',
            'mime_type' => 'image/webp',
            'size' => 1024,
            'alt_text' => 'Foto anggota',
        ]);
    }

    private function admin(): void
    {
        Storage::fake('public');
        Sanctum::actingAs(User::factory()->create());
    }

    public function test_media_bebas_dihapus_beserta_berkasnya(): void
    {
        $this->admin();
        $media = $this->media();

        $this->deleteJson("/api/admin/media/{$media->id}")->assertNoContent();

        Storage::disk('public')->assertMissing($media->path);
        $this->assertDatabaseMissing('media', ['id' => $media->id]);
    }

    public function test_media_yang_dipakai_ditolak_dengan_daftar_pemakaian(): void
    {
        $this->admin();
        $media = $this->media();
        $member = Member::factory()->create(['name' => 'Deopatria', 'photo_media_id' => $media->id]);
        $project = Project::factory()->create(['title' => 'Portofolio Tim', 'cover_media_id' => $media->id]);
        $project->gallery()->attach($media->id, ['sort_order' => 0]);
        $project->delete();

        // force tidak berlaku untuk media yang masih aktif dipakai.
        $response = $this->deleteJson("/api/admin/media/{$media->id}?force=1")
            ->assertConflict()
            ->assertJsonPath('can_force', false);

        $this->assertEqualsCanonicalizing([
            'Foto Deopatria',
            'Sampul proyek "Portofolio Tim" (di Tempat Sampah)',
            'Galeri proyek "Portofolio Tim" (di Tempat Sampah)',
        ], array_column($response->json('usages'), 'label'));
        Storage::disk('public')->assertExists($media->path);
        $this->assertSame($media->id, $member->fresh()->photo_media_id);
    }

    public function test_media_di_konten_halaman_terdeteksi_lewat_url(): void
    {
        $this->admin();
        $media = $this->media();
        $page = PageContent::create(['key' => 'home', 'draft' => ['hero' => ['image' => ['url' => $media->url, 'alt' => 'Hero']]]]);

        $this->deleteJson("/api/admin/media/{$media->id}")
            ->assertConflict()
            ->assertJsonPath('usages.0.label', 'Draf Halaman Beranda');

        // Hanya tersisa di riwayat: butuh konfirmasi, lalu boleh dihapus.
        $page->publish(null);
        $page->update(['published' => ['hero' => []]]);
        $this->deleteJson("/api/admin/media/{$media->id}")
            ->assertConflict()
            ->assertJsonPath('can_force', true)
            ->assertJsonPath('usages.0.scope', 'history');
        $this->deleteJson("/api/admin/media/{$media->id}?force=1")->assertNoContent();
        Storage::disk('public')->assertMissing($media->path);
    }

    public function test_teks_alternatif_bisa_diubah(): void
    {
        $this->admin();
        $media = $this->media();

        $this->patchJson("/api/admin/media/{$media->id}", ['alt_text' => 'Foto baru'])
            ->assertOk()
            ->assertJsonPath('data.alt_text', 'Foto baru');
        $this->patchJson("/api/admin/media/{$media->id}", [])->assertUnprocessable();

        $media->user_id = User::factory()->create()->id;
        $media->save();
        $this->patchJson("/api/admin/media/{$media->id}", ['alt_text' => 'x'])->assertForbidden();
    }

    public function test_metadata_dibuang_dan_orientasi_kamera_diterapkan(): void
    {
        $this->admin();
        $image = imagecreatetruecolor(40, 20);
        ob_start();
        imagejpeg($image);
        $jpeg = ob_get_clean();
        // EXIF minimal: Orientation = 6 (kamera tegak) dan Make = penanda yang harus hilang.
        $tiff = "MM\0*".pack('N', 8).pack('n', 2)
            .pack('nnN', 0x010F, 2, 8).pack('N', 38)
            .pack('nnN', 0x0112, 3, 1).pack('nn', 6, 0)
            .pack('N', 0)."RAHASIA\0";
        $app1 = "Exif\0\0".$tiff;
        $jpeg = substr($jpeg, 0, 2)."\xFF\xE1".pack('n', strlen($app1) + 2).$app1.substr($jpeg, 2);

        $data = $this->postJson('/api/admin/media', ['file' => UploadedFile::fake()->createWithContent('hp.jpg', $jpeg)])
            ->assertCreated()
            ->assertJsonPath('data.width', 20)
            ->assertJsonPath('data.height', 40)
            ->json('data');

        $stored = Storage::disk('public')->get($data['path']);
        $this->assertStringNotContainsString('RAHASIA', $stored);
        $this->assertSame(strlen($stored), $data['size']);
    }

    public function test_png_transparan_tetap_transparan(): void
    {
        $this->admin();
        $image = imagecreatetruecolor(4, 4);
        imagesavealpha($image, true);
        imagefill($image, 0, 0, imagecolorallocatealpha($image, 0, 0, 0, 127));
        ob_start();
        imagepng($image);

        $path = $this->postJson('/api/admin/media', ['file' => UploadedFile::fake()->createWithContent('logo.png', ob_get_clean())])
            ->assertCreated()->json('data.path');

        $stored = imagecreatefromstring(Storage::disk('public')->get($path));
        $this->assertSame(127, imagecolorsforindex($stored, imagecolorat($stored, 0, 0))['alpha']);
    }

    public function test_gambar_rusak_ditolak_tanpa_meninggalkan_berkas(): void
    {
        $this->admin();
        $png = UploadedFile::fake()->image('a.png', 50, 50)->getContent();

        $this->postJson('/api/admin/media', ['file' => UploadedFile::fake()->createWithContent('a.png', substr($png, 0, 40))])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('file');

        $this->assertSame([], Storage::disk('public')->allFiles());
        $this->assertDatabaseCount('media', 0);
    }

    public function test_berkas_dibuang_bila_pencatatan_gagal(): void
    {
        $this->admin();
        Media::creating(fn () => throw new \RuntimeException('database mati'));

        $this->postJson('/api/admin/media', ['file' => UploadedFile::fake()->image('a.png')])->assertServerError();

        $this->assertSame([], Storage::disk('public')->allFiles());
        Media::flushEventListeners();
    }

    public function test_media_yang_sudah_dihapus_ditolak_sebagai_isian(): void
    {
        $this->admin();
        $member = Member::factory()->create();
        $this->patchJson("/api/admin/members/{$member->id}", ['photo_media_id' => 999])
            ->assertUnprocessable()->assertJsonValidationErrors('photo_media_id');
    }
}
