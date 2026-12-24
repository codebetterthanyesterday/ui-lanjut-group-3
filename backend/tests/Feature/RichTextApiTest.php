<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Member;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Kolom HTML turunan (E14-01): ada di respons untuk tampil, tidak pernah ikut tersimpan. */
class RichTextApiTest extends TestCase
{
    use RefreshDatabase;

    private const TEAM = '/api/member/team-projects';

    private function asAdmin(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
    }

    private function asMember(array $attributes = []): Member
    {
        $user = User::factory()->create(['role' => 'member']);
        $member = Member::factory()->create($attributes + ['user_id' => $user->id]);
        Sanctum::actingAs($user);

        return $member;
    }

    private function versions(int $id): array
    {
        return Project::find($id)->only(['version', 'draft_version']);
    }

    private function assertNothingStored(): void
    {
        foreach (['projects' => 'draft', 'project_revisions' => 'content', 'members' => 'draft', 'member_revisions' => 'profile'] as $table => $column) {
            foreach (DB::table($table)->pluck($column) as $json) {
                $this->assertStringNotContainsString('_html', (string) $json, "$table.$column");
            }
        }
    }

    public function test_detail_proyek_membawa_html_dan_daftar_tidak(): void
    {
        $project = Project::factory()->create(['status' => 'published', 'body' => "## Masalah\n\nsatu\ndua"]);
        $html = "<h2>Masalah</h2>\n<p>satu<br />\ndua</p>";

        $this->getJson("/api/projects/$project->slug")->assertOk()
            ->assertJsonPath('data.body', "## Masalah\n\nsatu\ndua")->assertJsonPath('data.body_html', $html);
        $this->getJson('/api/projects')->assertJsonCount(1, 'data')->assertJsonMissingPath('data.0.body_html');

        $this->asAdmin();
        $this->getJson("/api/admin/projects/$project->id")->assertJsonPath('data.body_html', $html);
        $this->getJson('/api/admin/projects')->assertJsonCount(1, 'data')->assertJsonMissingPath('data.0.body_html');
        $this->patchJson("/api/admin/projects/$project->id", ['body' => null])->assertOk()->assertJsonPath('data.body_html', null);
    }

    public function test_detail_anggota_membawa_html_dan_daftar_tidak(): void
    {
        $member = Member::factory()->create(['about' => "satu\ndua"]);
        $member->experiences()->create(['period' => '2026', 'title' => 'Dev', 'org' => 'Tim', 'description' => '**API**', 'sort_order' => 0]);

        foreach (["/api/members/$member->slug" => '/api/members', "/api/admin/members/$member->id" => '/api/admin/members'] as $detail => $list) {
            $this->asAdmin();
            $this->getJson($detail)->assertOk()
                ->assertJsonPath('data.about', "satu\ndua")
                ->assertJsonPath('data.about_html', "<p>satu<br />\ndua</p>")
                ->assertJsonPath('data.experiences.0.description', '**API**')
                ->assertJsonPath('data.experiences.0.description_html', '<p><strong>API</strong></p>');
            $this->getJson($list)->assertJsonCount(1, 'data')->assertJsonMissingPath('data.0.about_html');
        }
    }

    public function test_admin_mengirim_balik_respons_tanpa_menyimpan_html(): void
    {
        $member = Member::factory()->create(['about' => '**a**']);
        $member->experiences()->create(['period' => '2026', 'title' => 'Dev', 'org' => 'Tim', 'description' => '**API**', 'sort_order' => 0]);
        $project = Project::factory()->create(['status' => 'published', 'body' => '**a**']);
        $this->asAdmin();

        $data = $this->getJson("/api/admin/members/$member->id")->json('data');
        $this->patchJson("/api/admin/members/$member->id", array_filter($data, fn ($v) => $v !== []))->assertOk()
            ->assertJsonPath('data.experiences.0.description', '**API**');

        $data = $this->getJson("/api/admin/projects/$project->id")->json('data');
        $this->patchJson("/api/admin/projects/$project->id", ['title' => 'Judul lain', 'body' => $data['body'], 'body_html' => '<p>palsu</p>', 'version' => $data['version']])
            ->assertOk()->assertJsonPath('data.body_html', '<p><strong>a</strong></p>');
        $this->assertDatabaseCount('project_revisions', 1);
        $this->assertNothingStored();
    }

    public function test_draf_ketua_dan_antrean_tinjauan(): void
    {
        $this->asMember();
        $id = $this->postJson(self::TEAM, ['title' => 'Pantau', 'summary' => 'Ringkas', 'body' => '*lama*', 'year' => 2026,
            'category_id' => Category::create(['name' => 'Web App'])->id, 'contribution' => 'Frontend'])
            ->assertCreated()->assertJsonPath('data.body_html', '<p><em>lama</em></p>')->json('data.id');
        $lead = auth()->user();
        $this->postJson(self::TEAM."/$id/submission", $this->versions($id))->assertOk();

        $this->asAdmin();
        // Terbit pertama: seluruh isi dibaca, belum ada pembanding.
        $review = $this->getJson('/api/admin/project-reviews')->assertJsonPath('data.0.content.body_html', '<p><em>lama</em></p>');
        $this->assertSame([], $review->json('data.0.before'));
        $this->postJson("/api/admin/projects/$id/review", ['action' => 'approve'] + $this->versions($id))->assertNoContent();

        Sanctum::actingAs($lead);
        // Mengirim balik kolom HTML dengan isi yang sama tidak dihitung sebagai perubahan.
        $this->putJson(self::TEAM."/$id", ['body' => '*lama*', 'body_html' => '<p>palsu</p>'] + $this->versions($id))->assertOk();
        $this->postJson(self::TEAM."/$id/submission", $this->versions($id))->assertConflict();

        $this->putJson(self::TEAM."/$id", ['body' => '**baru**', 'body_html' => '<p>palsu</p>'] + $this->versions($id))->assertOk()
            ->assertJsonPath('data.body', '**baru**')->assertJsonPath('data.body_html', '<p><strong>baru</strong></p>');
        $this->getJson(self::TEAM."/$id")->assertJsonPath('data.body_html', '<p><strong>baru</strong></p>');
        $this->getJson(self::TEAM)->assertJsonCount(1, 'data')->assertJsonMissingPath('data.0.body_html');
        $this->getJson('/api/projects/'.Project::find($id)->slug)->assertJsonPath('data.body_html', '<p><em>lama</em></p>');
        $this->postJson(self::TEAM."/$id/submission", $this->versions($id))->assertOk();

        $this->asAdmin();
        $review = $this->getJson('/api/admin/project-reviews')
            ->assertJsonPath('data.0.before.body', '*lama*')
            ->assertJsonPath('data.0.before.body_html', '<p><em>lama</em></p>')
            ->assertJsonPath('data.0.content.body_html', '<p><strong>baru</strong></p>');
        $this->assertSame(['body' => '**baru**'], $review->json('data.0.changes'));
        $this->postJson("/api/admin/projects/$id/review", ['action' => 'approve'] + $this->versions($id))->assertNoContent();
        $this->assertDatabaseCount('project_revisions', 1);
        $this->assertNothingStored();
    }

    public function test_tinjauan_tanpa_perubahan_cerita_tidak_membawa_html(): void
    {
        $member = $this->asMember();
        $project = Project::factory()->create(['status' => 'published', 'body' => 'Tetap', 'lead_member_id' => null, 'category_id' => Category::create(['name' => 'Web App'])->id]);
        $project->members()->attach($member, ['status' => Project::MEMBER_ACCEPTED, 'contribution' => 'Frontend']);
        $project->forceFill(['lead_member_id' => $member->id])->save();
        $this->putJson(self::TEAM."/$project->id", ['title' => 'Judul baru'] + $this->versions($project->id))->assertOk();
        $this->postJson(self::TEAM."/$project->id/submission", $this->versions($project->id))->assertOk();

        $this->asAdmin();
        $this->getJson('/api/admin/project-reviews')
            ->assertJsonPath('data.0.content', ['title' => 'Judul baru'])
            ->assertJsonMissingPath('data.0.before.body_html');
    }

    public function test_profil_portal_memakai_isi_draf_dan_menerima_kiriman_balik(): void
    {
        $member = $this->asMember(['about' => 'Terbit', 'socials' => []]);
        $member->experiences()->create(['period' => '2026', 'title' => 'Dev', 'org' => 'Tim', 'description' => "satu\ndua", 'sort_order' => 0]);

        $data = $this->getJson('/api/member/profile')->assertOk()
            ->assertJsonPath('data.about_html', '<p>Terbit</p>')
            ->assertJsonPath('data.experiences.0.description_html', "<p>satu<br />\ndua</p>")->json('data');

        $profile = ['about' => '**Draf**', 'about_html' => '<p>palsu</p>', 'experiences' => $data['experiences']];
        $this->putJson('/api/member/profile', ['version' => 1, 'draft_version' => 0, 'profile' => $profile])->assertOk();
        $this->getJson('/api/member/profile')
            ->assertJsonPath('data.about', '**Draf**')
            ->assertJsonPath('data.about_html', '<p><strong>Draf</strong></p>')
            ->assertJsonPath('data.experiences.0.description_html', "<p>satu<br />\ndua</p>");
        $this->getJson("/api/members/$member->slug")->assertJsonPath('data.about_html', '<p>Terbit</p>');
        $this->assertNothingStored();

        $this->postJson('/api/member/profile/publish', ['version' => 1, 'draft_version' => 1])->assertOk();
        $this->getJson("/api/members/$member->slug")->assertJsonPath('data.about_html', '<p><strong>Draf</strong></p>');
        $this->assertNothingStored();

        // Riwayat memuat isi sebelum terbit; yang dipulihkan teks aslinya, bukan hasil tampilnya.
        $versions = $this->getJson('/api/member/profile')->json('data');
        $revision = $this->getJson('/api/member/profile/revisions')->json('0.id');
        $this->postJson("/api/member/profile/revisions/$revision/restore", ['version' => $versions['version'], 'draft_version' => $versions['draft_version']])->assertNoContent();
        $this->getJson('/api/member/profile')
            ->assertJsonPath('data.about', 'Terbit')
            ->assertJsonPath('data.experiences.0.description', "satu\ndua");
        $this->assertNothingStored();
    }
}
