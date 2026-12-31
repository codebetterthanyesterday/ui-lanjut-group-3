<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Media;
use App\Models\Member;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Proses bisnis proyek: ketua mengelola, admin meninjau, kontributor mengonfirmasi. */
class TeamProjectTest extends TestCase
{
    use RefreshDatabase;

    private const URL = '/api/member/team-projects';

    private function member(): Member
    {
        $user = User::factory()->create(['role' => 'member']);

        return Member::factory()->create(['user_id' => $user->id]);
    }

    private function as(Member $member): self
    {
        Sanctum::actingAs($member->account->fresh());

        return $this;
    }

    private function asAdmin(): self
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));

        return $this;
    }

    private function content(array $extra = []): array
    {
        return $extra + ['title' => 'Pantau Kebun', 'summary' => 'Ringkas', 'body' => 'Cerita', 'year' => 2026,
            'category_id' => Category::firstOrCreate(['name' => 'Web App'])->id, 'contribution' => 'Frontend'];
    }

    private function versions(int $id): array
    {
        return Project::find($id)->only(['version', 'draft_version']);
    }

    private function draft(Member $lead, array $extra = []): int
    {
        return $this->as($lead)->postJson(self::URL, $this->content($extra))->assertCreated()->json('data.id');
    }

    private function published(Member $lead): int
    {
        $id = $this->draft($lead);
        $this->postJson(self::URL."/$id/submission", $this->versions($id))->assertOk();
        $this->asAdmin()->postJson("/api/admin/projects/$id/review", ['action' => 'approve'] + $this->versions($id))->assertNoContent();

        return $id;
    }

    private function join(int $id, Member $lead, Member $other): void
    {
        $this->as($lead)->postJson(self::URL."/$id/members", ['member_id' => $other->id, 'contribution' => 'API'])->assertOk();
        $this->as($other)->postJson(self::URL."/$id/membership", ['accept' => true])->assertNoContent();
    }

    public function test_creator_becomes_lead_and_draft_stays_private(): void
    {
        $lead = $this->member();
        $id = $this->draft($lead);
        $this->getJson(self::URL."/$id")->assertOk()->assertJsonPath('data.is_lead', true)
            ->assertJsonPath('data.status', 'draft')->assertJsonPath('data.members.0.status', 'accepted');
        $this->getJson('/api/projects/pantau-kebun')->assertNotFound();

        $this->as($this->member());
        $this->getJson(self::URL)->assertJsonCount(0, 'data');
        $this->getJson(self::URL."/$id")->assertNotFound();
        $this->putJson(self::URL."/$id", ['title' => 'X'] + $this->versions($id))->assertNotFound();
    }

    public function test_admin_only_fields_are_rejected(): void
    {
        $this->as($this->member());
        foreach (['status' => 'published', 'is_featured' => true, 'slug' => 'x', 'seo_title' => 'x', 'sort_order' => 0, 'lead_member_id' => 1] as $key => $value) {
            $this->postJson(self::URL, $this->content([$key => $value]))->assertJsonValidationErrors($key);
        }
        $this->assertDatabaseCount('projects', 0);
    }

    public function test_contributor_reads_but_does_not_manage(): void
    {
        [$lead, $other] = [$this->member(), $this->member()];
        $id = $this->draft($lead);
        $this->join($id, $lead, $other);
        $this->getJson(self::URL."/$id")->assertOk()->assertJsonPath('data.is_lead', false);
        $this->putJson(self::URL."/$id", ['title' => 'X'] + $this->versions($id))->assertForbidden();
        $this->postJson(self::URL."/$id/submission", $this->versions($id))->assertForbidden();
        $this->postJson(self::URL."/$id/members", ['member_id' => $this->member()->id])->assertForbidden();
        $this->putJson(self::URL."/$id/transfer", ['member_id' => $other->id])->assertForbidden();
        $this->deleteJson(self::URL."/$id")->assertForbidden();
        $this->patchJson("/api/member/projects/$id", ['contribution' => 'Backend'])->assertNoContent();
        $this->assertSame('Backend', Project::find($id)->members()->find($other->id)->pivot->contribution);
        $this->getJson('/api/admin/project-reviews')->assertForbidden();
        $this->postJson("/api/admin/projects/$id/review", ['action' => 'approve'])->assertForbidden();
    }

    public function test_submission_requires_complete_content_and_locks_the_draft(): void
    {
        $lead = $this->member();
        $id = $this->draft($lead, ['summary' => null, 'contribution' => null]);
        $this->postJson(self::URL."/$id/submission", $this->versions($id))->assertJsonValidationErrors(['summary', 'contribution']);
        $this->patchJson("/api/member/projects/$id", ['contribution' => 'Frontend']);
        $this->putJson(self::URL."/$id", ['summary' => 'Ada'] + $this->versions($id))->assertOk();
        $this->postJson(self::URL."/$id/submission", $this->versions($id))->assertOk()->assertJsonPath('data.review.status', 'pending');
        $this->postJson(self::URL."/$id/submission", $this->versions($id))->assertConflict();
        $this->putJson(self::URL."/$id", ['title' => 'X'] + $this->versions($id))->assertConflict();
        $this->deleteJson(self::URL."/$id")->assertConflict();
        $this->deleteJson(self::URL."/$id/submission")->assertOk()->assertJsonPath('data.review.status', 'cancelled');
        $this->putJson(self::URL."/$id", ['title' => 'Baru'] + $this->versions($id))->assertOk();
        $this->deleteJson(self::URL."/$id")->assertNoContent();
        $this->assertSoftDeleted('projects', ['id' => $id]);
    }

    public function test_outline_without_text_cannot_be_submitted(): void
    {
        $lead = $this->member();
        $id = $this->draft($lead, ['body' => "## Latar belakang\n\n## Hasil"]);
        $this->postJson(self::URL."/$id/submission", $this->versions($id))->assertJsonValidationErrors(['body' => 'baru berisi judul']);
        $this->putJson(self::URL."/$id", ['body' => "## Hasil\n\nPanen tercatat."] + $this->versions($id))->assertOk();
        $this->postJson(self::URL."/$id/submission", $this->versions($id))->assertOk();
    }

    public function test_admin_returns_with_note_then_approves(): void
    {
        $lead = $this->member();
        $id = $this->draft($lead);
        $this->postJson(self::URL."/$id/submission", $this->versions($id))->assertOk();
        $this->asAdmin()->getJson('/api/admin/project-reviews')->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.lead.id', $lead->id);
        $this->postJson("/api/admin/projects/$id/review", ['action' => 'return'] + $this->versions($id))->assertJsonValidationErrors('note');
        $this->postJson("/api/admin/projects/$id/review", ['action' => 'return', 'note' => 'Tambah gambar'] + $this->versions($id))->assertNoContent();
        $this->getJson('/api/projects/pantau-kebun')->assertNotFound();
        $this->as($lead)->getJson(self::URL."/$id")->assertJsonPath('data.review.note', 'Tambah gambar')->assertJsonPath('data.status', 'draft');
        $this->postJson(self::URL."/$id/submission", $this->versions($id))->assertOk();
        $this->asAdmin()->postJson("/api/admin/projects/$id/review", ['action' => 'approve'] + $this->versions($id))->assertNoContent();
        $this->getJson('/api/projects/pantau-kebun')->assertOk();
        $this->postJson("/api/admin/projects/$id/review", ['action' => 'approve'] + $this->versions($id))->assertConflict();
    }

    public function test_published_version_stays_until_change_is_approved(): void
    {
        $lead = $this->member();
        $id = $this->published($lead);
        $this->as($lead)->postJson(self::URL."/$id/submission", $this->versions($id))->assertConflict();
        $this->putJson(self::URL."/$id", ['title' => 'Judul Baru'] + $this->versions($id))->assertOk()
            ->assertJsonPath('data.title', 'Judul Baru')->assertJsonPath('data.has_changes', true);
        $this->getJson('/api/projects/pantau-kebun')->assertJsonPath('data.title', 'Pantau Kebun');
        $this->postJson(self::URL."/$id/submission", $this->versions($id))->assertOk();
        $this->asAdmin()->getJson('/api/admin/project-reviews')
            ->assertJsonPath('data.0.changes', ['title' => 'Judul Baru'])->assertJsonPath('data.0.before', ['title' => 'Pantau Kebun']);
        $this->postJson("/api/admin/projects/$id/review", ['action' => 'approve'] + $this->versions($id))->assertNoContent();
        $this->getJson('/api/projects/pantau-kebun')->assertJsonPath('data.title', 'Judul Baru');
        $this->assertSame('Pantau Kebun', json_decode(DB::table('project_revisions')->value('content'), true)['title']);
        $this->as($lead)->deleteJson(self::URL."/$id")->assertConflict();
    }

    public function test_conflicts_are_detected_when_admin_edits_meanwhile(): void
    {
        $lead = $this->member();
        $id = $this->published($lead);
        $old = $this->versions($id);
        $this->as($lead)->putJson(self::URL."/$id", ['title' => 'Dari ketua'] + $old)->assertOk();
        $this->putJson(self::URL."/$id", ['title' => 'Basi'] + $old)->assertConflict();
        $this->postJson(self::URL."/$id/submission", $this->versions($id))->assertOk();
        $this->asAdmin()->patchJson("/api/admin/projects/$id", ['summary' => 'Dari admin', 'version' => 99])->assertConflict();
        $this->patchJson("/api/admin/projects/$id", ['summary' => 'Dari admin'])->assertOk();
        $this->postJson("/api/admin/projects/$id/review", ['action' => 'approve'] + $this->versions($id))->assertConflict();
        $this->postJson("/api/admin/projects/$id/review", ['action' => 'approve', 'rebase' => true] + $this->versions($id))->assertNoContent();
        $this->assertSame('Dari ketua', Project::find($id)->title);
        $this->assertDatabaseCount('project_revisions', 2);
    }

    public function test_archive_request_and_republish(): void
    {
        $lead = $this->member();
        $id = $this->published($lead);
        $this->as($lead)->postJson(self::URL."/$id/submission", ['kind' => 'archive'] + $this->versions($id))->assertOk();
        $this->getJson('/api/projects/pantau-kebun')->assertOk();
        $this->asAdmin()->postJson("/api/admin/projects/$id/review", ['action' => 'approve'] + $this->versions($id))->assertNoContent();
        $this->getJson('/api/projects/pantau-kebun')->assertNotFound();
        $this->as($lead)->postJson(self::URL."/$id/submission", $this->versions($id))->assertOk();
        // Admin menerbitkan langsung dari editor: pengajuan ikut selesai.
        $this->asAdmin()->patchJson("/api/admin/projects/$id", ['status' => 'published'])->assertOk()->assertJsonPath('data.pending_review', null);
        $this->assertDatabaseMissing('project_reviews', ['status' => 'pending']);
    }

    public function test_contributor_is_public_only_after_accepting(): void
    {
        [$lead, $other] = [$this->member(), $this->member()];
        $id = $this->published($lead);
        $this->as($lead)->postJson(self::URL."/$id/members", ['member_id' => $other->id, 'contribution' => 'API'])->assertOk();
        $this->postJson(self::URL."/$id/members", ['member_id' => $other->id])->assertConflict();
        $this->getJson('/api/projects/pantau-kebun')->assertJsonCount(1, 'data.members');
        $this->getJson('/api/projects')->assertJsonCount(1, 'data.0.members');
        $this->getJson("/api/members/$other->slug")->assertJsonCount(0, 'data.projects');
        $this->getJson("/api/members/$lead->slug")->assertJsonCount(1, 'data.projects.0.members');

        $this->as($other)->getJson(self::URL)->assertJsonPath('data.0.my_status', 'invited');
        $this->getJson('/api/member/projects')->assertJsonCount(0, 'projects');
        $this->patchJson("/api/member/projects/$id", ['contribution' => 'X'])->assertNotFound();
        $this->postJson(self::URL."/$id/membership", ['accept' => true, 'contribution' => 'Backend'])->assertNoContent();
        $this->postJson(self::URL."/$id/membership", ['accept' => true])->assertConflict();
        $this->getJson('/api/projects/pantau-kebun')->assertJsonPath('data.members.1.contribution', 'Backend');
        $this->getJson("/api/members/$other->slug")->assertJsonCount(1, 'data.projects');

        $this->deleteJson(self::URL."/$id/membership")->assertNoContent();
        $this->getJson('/api/projects/pantau-kebun')->assertJsonCount(1, 'data.members');
    }

    public function test_declined_member_loses_access_and_can_be_invited_again(): void
    {
        [$lead, $other] = [$this->member(), $this->member()];
        $id = $this->draft($lead);
        $this->postJson(self::URL."/$id/members", ['member_id' => $other->id])->assertOk();
        $this->as($other)->postJson(self::URL."/$id/membership", ['accept' => false])->assertNoContent();
        $this->getJson(self::URL."/$id")->assertNotFound();
        $this->asAdmin()->getJson("/api/admin/projects/$id")->assertJsonCount(1, 'data.members');
        $this->as($lead)->getJson(self::URL."/$id")->assertJsonPath('data.members.1.status', 'declined');
        $this->postJson(self::URL."/$id/members", ['member_id' => $other->id])->assertOk();
        $this->deleteJson(self::URL."/$id/members/$other->id")->assertOk()->assertJsonCount(1, 'data.members');
    }

    public function test_leadership_transfer_needs_consent(): void
    {
        [$lead, $other] = [$this->member(), $this->member()];
        $id = $this->draft($lead);
        $this->deleteJson(self::URL."/$id/membership")->assertConflict();
        $this->putJson(self::URL."/$id/transfer", ['member_id' => $other->id])->assertJsonValidationErrors('member_id');
        $this->join($id, $lead, $other);
        $this->postJson(self::URL."/$id/transfer", ['accept' => true])->assertConflict();
        $this->as($lead)->putJson(self::URL."/$id/transfer", ['member_id' => $other->id])->assertOk()->assertJsonPath('data.is_lead', true);
        $this->as($other)->postJson(self::URL."/$id/transfer", ['accept' => true])->assertNoContent();
        $this->getJson(self::URL."/$id")->assertJsonPath('data.is_lead', true)->assertJsonPath('data.next_lead', null);
        $this->as($lead)->deleteJson(self::URL."/$id/membership")->assertNoContent();
        $this->getJson(self::URL."/$id")->assertNotFound();
    }

    public function test_admin_appoints_lead_and_lead_stays_in_team(): void
    {
        [$first, $second] = [$this->member(), $this->member()];
        $project = Project::factory()->create();
        $this->asAdmin()->patchJson("/api/admin/projects/$project->id", ['lead_member_id' => $first->id])->assertOk()
            ->assertJsonPath('data.lead.id', $first->id)->assertJsonPath('data.members.0.id', $first->id);
        $this->patchJson("/api/admin/projects/$project->id", ['members' => []])->assertJsonValidationErrors('members');
        $this->patchJson("/api/admin/projects/$project->id", ['lead_member_id' => $second->id, 'members' => [['id' => $second->id]]])
            ->assertOk()->assertJsonPath('data.lead.id', $second->id)->assertJsonCount(1, 'data.members');
        $this->postJson('/api/admin/projects', ['title' => 'Baru', 'tone' => 'blue', 'lead_member_id' => $first->id])
            ->assertCreated()->assertJsonPath('data.lead.id', $first->id);
    }

    public function test_lead_uses_own_images_and_they_open_after_publishing(): void
    {
        Storage::fake('local');
        [$lead, $other] = [$this->member(), $this->member()];
        $image = function (Member $owner): Media {
            $media = new Media(['disk' => 'local', 'path' => "portfolio/$owner->id.png", 'original_name' => 'a.png', 'mime_type' => 'image/png', 'size' => 1]);
            $media->user_id = $owner->user_id;
            $media->save();
            Storage::disk('local')->put($media->path, 'x');

            return $media;
        };
        [$mine, $foreign] = [$image($lead), $image($other)];
        $this->as($lead)->postJson(self::URL, $this->content(['cover_media_id' => $foreign->id]))->assertJsonValidationErrors('cover_media_id');
        $id = $this->draft($lead, ['cover_media_id' => $mine->id, 'gallery' => [['media_id' => $mine->id, 'caption' => 'Layar']]]);
        $this->get("/api/portfolio/files/$mine->id")->assertNotFound();
        $this->postJson(self::URL."/$id/submission", $this->versions($id))->assertOk();
        $this->asAdmin()->postJson("/api/admin/projects/$id/review", ['action' => 'approve'] + $this->versions($id))->assertNoContent();
        $this->get("/api/portfolio/files/$mine->id")->assertOk();
        // Dilepas di perubahan yang belum disetujui: masih dipakai versi terbit.
        $this->as($lead)->putJson(self::URL."/$id", ['cover_media_id' => null, 'gallery' => []] + $this->versions($id))->assertOk();
        $this->deleteJson("/api/member/media/$mine->id")->assertConflict();
    }

    public function test_deleted_category_does_not_block_approval(): void
    {
        $lead = $this->member();
        $id = $this->published($lead);
        $category = Category::create(['name' => 'Sementara']);
        $this->as($lead)->putJson(self::URL."/$id", ['category_id' => $category->id] + $this->versions($id))->assertOk();
        $this->postJson(self::URL."/$id/submission", $this->versions($id))->assertOk();
        $category->delete();
        $this->asAdmin()->postJson("/api/admin/projects/$id/review", ['action' => 'approve'] + $this->versions($id))->assertNoContent();
        $this->assertNull(Project::find($id)->category_id);
    }

    public function test_pending_proposals_become_projects_under_review(): void
    {
        $lead = $this->member();
        $migration = require database_path('migrations/2026_12_24_000002_convert_project_proposals.php');
        $migration->down();
        Project::factory()->create(['title' => 'Galeri', 'slug' => 'galeri']);
        $row = ['member_id' => $lead->id, 'user_id' => $lead->user_id, 'summary' => 'Galeri foto tim'];
        DB::table('project_proposals')->insert([$row + ['title' => 'Galeri', 'status' => 'pending'], $row + ['title' => 'Lama', 'status' => 'rejected']]);
        $migration->up();

        $project = Project::where('lead_member_id', $lead->id)->sole();
        $this->as($lead)->getJson(self::URL."/$project->id")->assertOk()->assertJsonPath('data.is_lead', true)
            ->assertJsonPath('data.slug', 'galeri-2')->assertJsonPath('data.body', 'Galeri foto tim')->assertJsonPath('data.review.status', 'pending');
        $this->getJson('/api/member/projects')->assertJsonCount(1, 'proposals')->assertJsonPath('proposals.0.title', 'Lama');
        // Usulan lama belum lengkap, jadi tidak bisa langsung diterbitkan.
        $this->asAdmin()->postJson("/api/admin/projects/$project->id/review", ['action' => 'approve'] + $this->versions($project->id))
            ->assertUnprocessable()->assertJsonValidationErrors(['summary', 'category_id']);

        $migration->down();
        $this->assertModelMissing($project);
        $this->assertDatabaseHas('project_proposals', ['title' => 'Galeri', 'status' => 'pending']);
        $migration->up();
    }

    public function test_review_queue_carries_readable_content(): void
    {
        $lead = $this->member();
        $id = $this->draft($lead);
        $this->postJson(self::URL."/$id/submission", $this->versions($id))->assertOk();
        $category = Project::find($id)->category_id;
        $this->asAdmin()->getJson('/api/admin/project-reviews')->assertOk()
            ->assertJsonPath('data.0.content.body', 'Cerita')->assertJsonPath("data.0.categories.$category", 'Web App');
    }

    public function test_member_reads_categories_for_the_editor(): void
    {
        Category::firstOrCreate(['name' => 'Web App']);
        $this->as($this->member())->getJson('/api/member/categories')->assertOk()->assertJsonPath('data.0.name', 'Web App');
    }

    public function test_member_added_by_admin_confirms_first(): void
    {
        [$lead, $other] = [$this->member(), $this->member()];
        $noAccount = Member::factory()->create();
        $id = $this->published($lead);
        $team = fn (Member ...$members) => ['members' => array_map(fn ($m) => ['id' => $m->id, 'contribution' => 'QA'], $members)];
        $this->asAdmin()->patchJson("/api/admin/projects/$id", $team($lead, $other, $noAccount))->assertOk()
            ->assertJsonPath('data.members.1.status', 'invited')->assertJsonPath('data.members.2.status', 'accepted');
        $this->getJson('/api/projects/pantau-kebun')->assertJsonCount(2, 'data.members');

        $this->as($other)->getJson('/api/member/dashboard')->assertJsonPath('awaiting', 1);
        $this->postJson(self::URL."/$id/membership", ['accept' => true])->assertNoContent();
        $this->getJson('/api/member/dashboard')->assertJsonPath('awaiting', 0);
        // Simpanan admin berikutnya tidak mengulang undangan yang sudah diterima.
        $this->asAdmin()->patchJson("/api/admin/projects/$id", $team($other, $lead))->assertOk()
            ->assertJsonPath('data.members.0.status', 'accepted')->assertJsonCount(2, 'data.members');
    }

    public function test_declined_answer_survives_admin_edit_until_invited_again(): void
    {
        [$lead, $other] = [$this->member(), $this->member()];
        $id = $this->draft($lead);
        $this->postJson(self::URL."/$id/members", ['member_id' => $other->id])->assertOk();
        $this->as($other)->postJson(self::URL."/$id/membership", ['accept' => false])->assertNoContent();
        $this->asAdmin()->patchJson("/api/admin/projects/$id", ['members' => [['id' => $lead->id]]])->assertOk();
        $this->as($lead)->getJson(self::URL."/$id")->assertJsonPath('data.members.1.status', 'declined');
        $this->asAdmin()->patchJson("/api/admin/projects/$id", ['members' => [['id' => $lead->id], ['id' => $other->id]]])
            ->assertOk()->assertJsonPath('data.members.1.status', 'invited');
    }

    public function test_team_conflict_is_detected_for_admin(): void
    {
        [$lead, $other, $third] = [$this->member(), $this->member(), $this->member()];
        $id = $this->draft($lead);
        $this->postJson(self::URL."/$id/members", ['member_id' => $other->id])->assertOk();
        $old = $this->asAdmin()->getJson("/api/admin/projects/$id")->json('data.team_version');
        // Menerima undangan bukan perubahan susunan.
        $this->as($other)->postJson(self::URL."/$id/membership", ['accept' => true])->assertNoContent();
        $this->asAdmin()->patchJson("/api/admin/projects/$id", ['lead_member_id' => $lead->id, 'team_version' => $old])->assertOk();
        $this->as($lead)->postJson(self::URL."/$id/members", ['member_id' => $third->id])->assertOk();
        $body = ['members' => [['id' => $lead->id]]];
        $this->asAdmin()->patchJson("/api/admin/projects/$id", $body + ['team_version' => $old])->assertConflict();
        $new = $this->getJson("/api/admin/projects/$id")->json('data.team_version');
        $this->patchJson("/api/admin/projects/$id", $body + ['team_version' => $new])->assertOk()->assertJsonCount(1, 'data.members');
    }

    public function test_only_members_with_accounts_can_be_invited(): void
    {
        [$lead, $other] = [$this->member(), $this->member()];
        $noAccount = Member::factory()->create();
        $id = $this->draft($lead);
        $this->getJson('/api/member/colleagues')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $other->id);
        $this->postJson(self::URL."/$id/members", ['member_id' => $noAccount->id])->assertJsonValidationErrors('member_id');
    }

    public function test_lead_discards_changes_and_keeps_published_version(): void
    {
        [$lead, $other] = [$this->member(), $this->member()];
        $id = $this->published($lead);
        $this->join($id, $lead, $other);
        $this->as($lead)->putJson(self::URL."/$id", ['title' => 'Judul baru'] + $this->versions($id))->assertOk()->assertJsonPath('data.has_changes', true);

        $this->as($other)->deleteJson(self::URL."/$id/changes", $this->versions($id))->assertForbidden();
        $this->as($lead)->deleteJson(self::URL."/$id/changes", $this->versions($id))->assertSuccessful();
        $this->getJson(self::URL."/$id")->assertJsonPath('data.has_changes', false)->assertJsonPath('data.title', 'Pantau Kebun');
    }
}
