<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\Member;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Foto anggota di API publik, admin, dan anggota di dalam proyek (E10-02). */
class MemberPhotoApiTest extends TestCase
{
    use RefreshDatabase;

    private function media(array $attributes = []): Media
    {
        return Media::create([
            'disk' => 'public',
            'path' => 'media/2026/12/foto.jpg',
            'original_name' => 'foto.jpg',
            'mime_type' => 'image/jpeg',
            'size' => 900,
            'alt_text' => 'Potret Fathin',
            'width' => 600,
            'height' => 600,
            ...$attributes,
        ]);
    }

    private function admin(): array
    {
        $user = User::factory()->create();

        return ['Authorization' => 'Bearer '.$user->createToken('cms')->plainTextToken];
    }

    public function test_public_list_and_detail_include_the_photo(): void
    {
        $media = $this->media();
        Member::factory()->create(['name' => 'Fathin', 'photo_media_id' => $media->id, 'sort_order' => 1]);
        Member::factory()->create(['name' => 'Yudi', 'sort_order' => 2]);

        $photo = ['id' => $media->id, 'url' => $media->url, 'alt' => 'Potret Fathin', 'width' => 600, 'height' => 600];

        $this->getJson('/api/members')
            ->assertOk()
            ->assertJsonPath('data.0.photo', $photo)
            ->assertJsonPath('data.1.photo', null);

        $this->getJson('/api/members/fathin')->assertOk()->assertJsonPath('data.photo', $photo);
    }

    public function test_alt_falls_back_to_the_name_and_deleted_media_gives_null(): void
    {
        $media = $this->media(['alt_text' => '']);
        Member::factory()->create(['name' => 'Junhaikal', 'photo_media_id' => $media->id]);
        $this->getJson('/api/members/junhaikal')->assertJsonPath('data.photo.alt', 'Junhaikal');

        $media->delete();
        $this->getJson('/api/members/junhaikal')->assertJsonPath('data.photo', null);
    }

    public function test_admin_keeps_photo_media_id_and_patch_updates_the_photo(): void
    {
        $headers = $this->admin();
        $member = Member::factory()->create();

        $this->getJson("/api/admin/members/{$member->id}", $headers)
            ->assertOk()
            ->assertJsonPath('data.photo_media_id', null)
            ->assertJsonPath('data.photo', null);

        $media = $this->media(['alt_text' => 'Foto baru']);
        $this->patchJson("/api/admin/members/{$member->id}", ['photo_media_id' => $media->id], $headers)
            ->assertOk()
            ->assertJsonPath('data.photo_media_id', $media->id)
            ->assertJsonPath('data.photo.alt', 'Foto baru');

        $this->getJson('/api/admin/members', $headers)->assertJsonPath('data.0.photo.url', $media->url);
    }

    public function test_members_inside_projects_carry_their_photo(): void
    {
        $media = $this->media();
        $fathin = Member::factory()->create(['name' => 'Fathin', 'photo_media_id' => $media->id]);
        $yudi = Member::factory()->create(['name' => 'Yudi']);
        $project = Project::factory()->create(['title' => 'Gatra']);
        $project->members()->attach([$fathin->id => ['sort_order' => 1], $yudi->id => ['sort_order' => 2]]);

        $this->getJson('/api/projects/gatra')
            ->assertJsonPath('data.members.0.photo.url', $media->url)
            ->assertJsonPath('data.members.1.photo', null);

        $this->getJson('/api/members/yudi')
            ->assertJsonPath('data.projects.0.members.0.photo.url', $media->url);
    }

    public function test_photos_are_eager_loaded_without_n_plus_one(): void
    {
        foreach (range(1, 4) as $i) {
            $member = Member::factory()->create(['photo_media_id' => $this->media(['path' => "m/{$i}.jpg"])->id]);
            Project::factory()->create()->members()->attach($member);
        }

        DB::enableQueryLog();
        $this->getJson('/api/members')->assertOk()->assertJsonCount(4, 'data');
        $this->getJson('/api/projects')->assertOk()->assertJsonCount(4, 'data');
        $media = collect(DB::getQueryLog())->filter(fn ($q) => str_contains($q['query'], 'from "media"'));
        // Satu query media untuk daftar anggota, satu untuk foto anggota di daftar proyek
        // (proyek tanpa sampul tidak memicu query sampul), berapa pun jumlah anggotanya.
        $this->assertCount(2, $media);
    }
}
