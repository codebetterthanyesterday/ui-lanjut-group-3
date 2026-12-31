<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PortalTest extends TestCase
{
    use RefreshDatabase;

    private function login(): Member
    {
        $user = User::factory()->create(['role' => 'member']);
        $member = Member::factory()->create(['user_id' => $user->id]);
        Sanctum::actingAs($user);

        return $member;
    }

    public function test_member_isolation()
    {
        $member = $this->login();
        $this->getJson('/api/admin/members')->assertForbidden();
        $this->getJson('/api/admin/media')->assertForbidden();
        $this->getJson('/api/admin/dashboard')->assertForbidden();
        $this->getJson('/api/member/dashboard')->assertOk()->assertJsonPath('profile.id', $member->id);
        $this->postJson('/api/admin/login', ['email' => $member->account->email, 'password' => 'password'])->assertUnauthorized();
        $this->postJson('/api/auth/login', ['email' => $member->account->email, 'password' => 'password'])->assertOk();
        $this->putJson('/api/member/profile', ['profile' => ['sort_order' => 10], 'version' => 1, 'draft_version' => 0])->assertUnprocessable();
    }

    public function test_single_use_invite()
    {
        $admin = User::factory()->create();
        $m = Member::factory()->create();
        Sanctum::actingAs($admin);
        Mail::shouldReceive('raw')->once()->andReturnUsing(function ($body) use (&$token) {
            preg_match('~/activate/(\w+)~', $body, $matches);
            $token = $matches[1];
        });
        $this->postJson("/api/admin/members/$m->id/invite", ['email' => 'member@example.com'])->assertNoContent();
        $credentials = ['token' => $token, 'password' => 'password123', 'password_confirmation' => 'password123'];
        $this->postJson('/api/auth/activate', $credentials)->assertNoContent();
        $this->postJson('/api/auth/activate', $credentials)->assertStatus(410);
        $this->assertSame('member', $m->fresh()->account->role);
        $this->patchJson("/api/admin/members/$m->id/account", ['action' => 'disable'])->assertNoContent();
        $this->postJson('/api/auth/login', ['email' => 'member@example.com', 'password' => 'password123'])->assertUnauthorized();
    }

    public function test_draft_publish_and_restore()
    {
        $m = $this->login();
        $url = "/api/members/$m->slug";
        $this->getJson('/api/member/profile')->assertOk()->assertJsonPath('data.version', 1);
        $v = ['version' => 1, 'draft_version' => 0];
        $this->putJson('/api/member/profile', $v + ['profile' => ['name' => 'Nama baru']])->assertOk();
        $this->getJson($url)->assertJsonPath('data.name', $m->name)->assertJsonMissingPath('data.draft')->assertJsonMissingPath('data.user_id');
        $this->postJson('/api/member/profile/publish', $v)->assertConflict();
        $v['draft_version']++;
        $this->postJson('/api/member/profile/publish', $v)->assertOk();
        $this->getJson($url)->assertJsonPath('data.name', 'Nama baru');
        $id = $this->getJson('/api/member/profile/revisions')->json('0.id');
        $this->postJson("/api/member/profile/revisions/$id/restore", ['version' => 2, 'draft_version' => 2])->assertNoContent();
        $this->getJson('/api/member/profile')->assertJsonPath('data.name', $m->name);
        $this->login();
        $this->postJson("/api/member/profile/revisions/$id/restore", ['version' => 1, 'draft_version' => 0])->assertNotFound();
    }

    public function test_admin_edits_invalidate_draft()
    {
        $m = $this->login();
        $this->putJson('/api/member/profile', ['version' => 1, 'draft_version' => 0, 'profile' => ['name' => 'Draf']])->assertOk();
        Sanctum::actingAs(User::factory()->create());
        $this->patchJson("/api/admin/members/$m->id", ['name' => 'Admin', 'version' => 1])->assertOk();
        $this->patchJson("/api/admin/members/$m->id", ['name' => 'Lama', 'version' => 1])->assertConflict();
        Sanctum::actingAs($m->account);
        $this->postJson('/api/member/profile/publish', ['version' => 2, 'draft_version' => 1])->assertConflict();
    }

    public function test_project_visibility_and_ownership()
    {
        $m = $this->login();
        $p = Project::factory()->create(['status' => 'published']);
        $m->projects()->attach($p);
        $this->patchJson("/api/member/projects/$p->id", ['visible' => false, 'title' => 'Changed'])->assertNoContent();
        $this->getJson("/api/members/$m->slug")->assertJsonCount(0, 'data.projects');
        $this->assertSame($p->title, $p->fresh()->title);
        $this->login();
        $this->patchJson("/api/member/projects/$p->id", ['visible' => true])->assertNotFound();
    }

    public function test_media_and_cv_are_private_until_published()
    {
        Storage::fake('local');
        $m = $this->login();
        $file = UploadedFile::fake()->createWithContent('cv.pdf', "%PDF-1.4\n%%EOF");
        $id = $this->postJson('/api/member/media', compact('file'))->assertCreated()->json('data.id');
        $this->getJson("/api/members/$m->slug/cv")->assertNotFound();
        $v = ['version' => 1, 'draft_version' => 0, 'profile' => ['cv_media_id' => $id]];
        $this->putJson('/api/member/profile', $v)->assertOk();
        $this->deleteJson("/api/member/media/$id")->assertConflict();
        $this->postJson('/api/member/profile/publish', ['version' => 1, 'draft_version' => 1])->assertOk();
        $this->get("/api/members/$m->slug/cv")->assertDownload();
        $this->login();
        $this->putJson('/api/member/profile', $v)->assertUnprocessable();
        $this->deleteJson("/api/member/media/$id")->assertForbidden();
        $this->getJson('/api/member/media')->assertJsonCount(0, 'data');
    }

    public function test_password_reset_revokes_sessions()
    {
        $m = $this->login();
        $m->account->createToken('old');
        $email = $m->account->email;
        Mail::shouldReceive('raw')->once()->andReturnUsing(function ($body) use (&$token) {
            preg_match('~/reset-password/(\w+)~', $body, $matches);
            $token = $matches[1];
        });
        $this->postJson('/api/auth/forgot-password', compact('email'))->assertNoContent();
        $this->postJson('/api/auth/reset-password', compact('token', 'email') + ['password' => 'password123', 'password_confirmation' => 'password123'])->assertNoContent();
        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_undangan_lama_dan_kedaluwarsa_ditolak(): void
    {
        Sanctum::actingAs(User::factory()->create());
        $member = Member::factory()->create();
        $tokens = [];
        Mail::shouldReceive('raw')->twice()->andReturnUsing(function ($body) use (&$tokens) {
            preg_match('~/activate/(\w+)~', $body, $match);
            $tokens[] = $match[1];
        });
        for ($i = 0; $i < 2; $i++) {
            $this->postJson("/api/admin/members/$member->id/invite", ['email' => 'baru@example.test'])->assertNoContent();
        }
        $payload = ['password' => 'contoh-123', 'password_confirmation' => 'contoh-123'];
        $this->postJson('/api/auth/activate', $payload + ['token' => $tokens[0]])->assertStatus(410);
        $this->travel(25)->hours();
        $this->postJson('/api/auth/activate', $payload + ['token' => $tokens[1]])->assertStatus(410);
        $this->assertNull($member->fresh()->user_id);
    }

    public function test_admin_dapat_menghubungkan_satu_profil_saja(): void
    {
        $admin = User::factory()->create();
        Sanctum::actingAs($admin);
        $m = Member::factory()->create();
        $other = Member::factory()->create();
        $this->postJson("/api/admin/members/$m->id/invite", ['email' => $admin->email])->assertNoContent();
        $this->postJson("/api/admin/members/$other->id/invite", ['email' => $admin->email])->assertConflict();
        $this->getJson('/api/member/dashboard')->assertJsonPath('profile.id', $m->id);
        $this->getJson('/api/admin/dashboard')->assertOk();
    }

    public function test_draf_foto_hanya_terlihat_setelah_terbit(): void
    {
        Storage::fake('local');
        $this->login();
        $upload = UploadedFile::fake()->createWithContent('foto.png', file_get_contents(base_path('../postman/fixtures/contoh-media.png')));
        $file = $this->postJson('/api/member/media', ['file' => $upload])->assertCreated()->json('data');
        $this->get($file['url'])->assertOk();
        $path = '/api/portfolio/files/'.$file['id'];
        $this->get($path)->assertNotFound();
        $this->putJson('/api/member/profile', ['version' => 1, 'draft_version' => 0, 'profile' => ['photo_media_id' => $file['id']]])->assertOk();
        $this->get($path)->assertNotFound();
        $this->postJson('/api/member/profile/publish', ['version' => 1, 'draft_version' => 1])->assertOk();
        $this->get($path)->assertOk();
    }

    public function test_anggota_tidak_dapat_mencabut_sesi_orang_lain(): void
    {
        $this->login();
        $other = User::factory()->create()->createToken('lain')->accessToken;
        $this->deleteJson('/api/auth/sessions/'.$other->id)->assertNotFound();
        $this->assertDatabaseHas('personal_access_tokens', ['id' => $other->id]);
    }

    public function test_media_di_riwayat_bisa_dihapus_dan_revisi_tetap_bisa_dipulihkan(): void
    {
        Storage::fake('local');
        $m = $this->login();
        $id = $this->postJson('/api/member/media', ['file' => UploadedFile::fake()->image('foto.png')])->assertCreated()->json('data.id');
        $this->patchJson("/api/member/media/$id", ['alt_text' => 'Potret'])->assertOk()->assertJsonPath('data.alt_text', 'Potret');

        foreach ([[1, 0, $id], [2, 2, null]] as [$version, $draft, $photo]) {
            $this->putJson('/api/member/profile', ['version' => $version, 'draft_version' => $draft, 'profile' => ['photo_media_id' => $photo]])->assertOk();
            $this->postJson('/api/member/profile/publish', ['version' => $version, 'draft_version' => $draft + 1])->assertOk();
        }

        $this->deleteJson("/api/member/media/$id")->assertConflict()->assertJsonPath('can_force', true);
        $this->deleteJson("/api/member/media/$id?force=1")->assertNoContent();

        $revision = DB::table('member_revisions')->where('member_id', $m->id)->latest('id')->value('id');
        $this->postJson("/api/member/profile/revisions/$revision/restore", ['version' => 3, 'draft_version' => 4])->assertNoContent();
        $this->getJson('/api/member/profile')->assertOk()->assertJsonPath('data.photo_media_id', null);
        $this->postJson('/api/member/profile/publish', ['version' => 3, 'draft_version' => 5])->assertOk();

        $this->login();
        $this->patchJson("/api/member/media/$id", ['alt_text' => 'x'])->assertNotFound();
    }

    public function test_pustaka_pribadi_hanya_untuk_pemiliknya(): void
    {
        Storage::fake('local');
        $this->login();
        $id = $this->postJson('/api/member/media', ['file' => UploadedFile::fake()->image('foto.png')])->assertCreated()->json('data.id');
        $this->get("/api/member/media/$id/file")->assertOk();
        $this->postJson("/api/member/media/$id/replace", ['file' => UploadedFile::fake()->createWithContent('cv.pdf', "%PDF-1.4\n%%EOF")])->assertUnprocessable();
        $this->postJson("/api/member/media/$id/replace", ['file' => UploadedFile::fake()->image('baru.png', 9, 9)])->assertOk()->assertJsonPath('data.width', 9);
        $this->deleteJson("/api/member/media/$id")->assertNoContent();

        $this->login();
        foreach (['', '/file'] as $path) {
            $this->getJson("/api/member/media/$id$path")->assertNotFound();
        }
        $this->postJson("/api/member/media/$id/restore")->assertForbidden();
        $this->deleteJson("/api/member/media/$id")->assertForbidden();
        $this->getJson('/api/member/media?trashed=1')->assertJsonCount(0, 'data');
    }

    public function test_akun_bersama_masuk_ganti_sandi_dan_keluar(): void
    {
        $user = User::factory()->create(['role' => 'member']);
        Member::factory()->create(['user_id' => $user->id]);
        $login = fn (string $password) => $this->postJson('/api/auth/login', ['email' => $user->email, 'password' => $password]);
        $token = $login('password')->assertOk()->json('token');
        $other = $login('password')->assertOk()->json('token');
        $as = function (string $token) {
            $this->app['auth']->forgetGuards();

            return $this->withToken($token);
        };

        $as($token)->getJson('/api/auth/me')->assertOk()->assertJsonFragment(['email' => $user->email]);
        $sessions = $as($token)->getJson('/api/auth/sessions')->assertOk()->assertJsonCount(2, 'sessions');
        $this->assertContains($sessions->json('current'), array_column($sessions->json('sessions'), 'id'));

        $as($token)->putJson('/api/auth/password', ['current_password' => 'password', 'password' => 'rahasia-baru', 'password_confirmation' => 'rahasia-baru'])->assertOk();
        $as($other)->getJson('/api/auth/me')->assertUnauthorized();
        $as($token)->postJson('/api/auth/logout')->assertSuccessful();
        $as($token)->getJson('/api/auth/me')->assertUnauthorized();
        $login('rahasia-baru')->assertOk();
    }

    public function test_draf_profil_dapat_dibuang(): void
    {
        $m = $this->login();
        $this->putJson('/api/member/profile', ['version' => 1, 'draft_version' => 0, 'profile' => ['name' => 'Draf']])->assertOk();
        $this->deleteJson('/api/member/profile', ['version' => 1, 'draft_version' => 0])->assertConflict();
        $this->deleteJson('/api/member/profile', ['version' => 1, 'draft_version' => 1])->assertNoContent();
        $this->getJson('/api/member/profile')->assertJsonPath('data.name', $m->name)->assertJsonPath('data.has_draft', false);
    }

    public function test_admin_melihat_akun_dan_memulihkan_revisi_anggota(): void
    {
        $m = $this->login();
        $v = ['version' => 1, 'draft_version' => 1];
        $this->putJson('/api/member/profile', ['version' => 1, 'draft_version' => 0, 'profile' => ['name' => 'Nama baru']])->assertOk();
        $this->postJson('/api/member/profile/publish', $v)->assertOk();
        $id = $this->getJson('/api/member/profile/revisions')->json('0.id');
        $this->postJson("/api/admin/members/$m->id/revisions/$id/restore", ['version' => 2, 'draft_version' => 2])->assertForbidden();

        Sanctum::actingAs(User::factory()->create());
        $this->getJson("/api/admin/members/$m->id/account")->assertOk()->assertJsonFragment(['email' => $m->account->email]);
        $this->postJson("/api/admin/members/$m->id/revisions/$id/restore", ['version' => 2, 'draft_version' => 2])->assertNoContent();
        $this->getJson("/api/members/$m->slug")->assertJsonPath('data.name', 'Nama baru');
        $this->assertSame($m->name, $m->fresh()->draft['name']);
    }
}
