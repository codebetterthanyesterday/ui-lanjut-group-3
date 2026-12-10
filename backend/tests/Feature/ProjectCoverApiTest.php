<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\Member;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Sampul proyek di API publik dan admin (E10-01). */
class ProjectCoverApiTest extends TestCase
{
    use RefreshDatabase;

    private function media(array $attributes = []): Media
    {
        return Media::create([
            'disk' => 'public',
            'path' => 'media/2026/12/sampul.png',
            'original_name' => 'sampul.png',
            'mime_type' => 'image/png',
            'size' => 1200,
            'alt_text' => 'Layar utama aplikasi',
            'width' => 1600,
            'height' => 1000,
            ...$attributes,
        ]);
    }

    private function admin(): array
    {
        $user = User::factory()->create();

        return ['Authorization' => 'Bearer '.$user->createToken('cms')->plainTextToken];
    }

    public function test_public_list_and_detail_include_the_cover(): void
    {
        $media = $this->media();
        Project::factory()->create(['title' => 'Dengan Sampul', 'cover_media_id' => $media->id, 'sort_order' => 1]);
        Project::factory()->create(['title' => 'Tanpa Sampul', 'sort_order' => 2]);

        $cover = [
            'id' => $media->id,
            'url' => $media->url,
            'alt' => 'Layar utama aplikasi',
            'width' => 1600,
            'height' => 1000,
        ];

        $this->getJson('/api/projects')
            ->assertOk()
            ->assertJsonPath('data.0.title', 'Dengan Sampul')
            ->assertJsonPath('data.0.cover', $cover)
            ->assertJsonPath('data.1.cover', null)
            ->assertJsonMissingPath('data.0.cover_media_id');

        $this->getJson('/api/projects/dengan-sampul')
            ->assertOk()
            ->assertJsonPath('data.cover', $cover);
        $this->assertStringEndsWith('/storage/media/2026/12/sampul.png', $media->url);
        $this->assertStringStartsWith('http', $media->url);
    }

    public function test_alt_falls_back_to_the_project_title(): void
    {
        $media = $this->media(['alt_text' => null]);
        Project::factory()->create(['title' => 'Gatra Tiket', 'cover_media_id' => $media->id]);

        $this->getJson('/api/projects/gatra-tiket')->assertJsonPath('data.cover.alt', 'Gatra Tiket');
    }

    public function test_deleted_media_gives_a_null_cover(): void
    {
        $media = $this->media();
        Project::factory()->create(['title' => 'Yatim', 'cover_media_id' => $media->id]);
        $media->delete();

        $this->getJson('/api/projects/yatim')->assertOk()->assertJsonPath('data.cover', null);
    }

    public function test_admin_detail_keeps_cover_media_id_and_adds_cover(): void
    {
        $headers = $this->admin();
        $media = $this->media();
        $project = Project::factory()->draft()->create(['cover_media_id' => $media->id]);
        $bare = Project::factory()->draft()->create();

        $this->getJson("/api/admin/projects/{$project->id}", $headers)
            ->assertOk()
            ->assertJsonPath('data.cover_media_id', $media->id)
            ->assertJsonPath('data.cover.url', $media->url)
            ->assertJsonPath('data.cover.alt', 'Layar utama aplikasi');

        $this->getJson("/api/admin/projects/{$bare->id}", $headers)
            ->assertJsonPath('data.cover_media_id', null)
            ->assertJsonPath('data.cover', null);

        // Mengganti sampul lewat PATCH langsung terlihat di respons.
        $other = $this->media(['path' => 'media/2026/12/lain.png', 'alt_text' => 'Sampul baru']);
        $this->patchJson("/api/admin/projects/{$bare->id}", ['cover_media_id' => $other->id], $headers)
            ->assertOk()
            ->assertJsonPath('data.cover.alt', 'Sampul baru');
    }

    public function test_cover_is_eager_loaded_without_n_plus_one(): void
    {
        foreach (range(1, 5) as $i) {
            Project::factory()->create(['cover_media_id' => $this->media(['path' => "media/{$i}.png"])->id]);
        }

        DB::enableQueryLog();
        $this->getJson('/api/projects')->assertOk()->assertJsonCount(5, 'data');
        $mediaQueries = collect(DB::getQueryLog())->filter(fn ($q) => str_contains($q['query'], '"media"'));
        $this->assertCount(1, $mediaQueries);
    }

    public function test_member_detail_projects_include_the_cover(): void
    {
        $media = $this->media();
        $member = Member::factory()->create(['name' => 'Fathin']);
        $project = Project::factory()->create(['cover_media_id' => $media->id]);
        $project->members()->attach($member, ['contribution' => 'Frontend']);

        $this->getJson('/api/members/fathin')
            ->assertOk()
            ->assertJsonPath('data.projects.0.cover.url', $media->url);
    }
}
