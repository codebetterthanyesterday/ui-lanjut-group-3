<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Models\Project;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PublicMemberApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_list_is_ordered_and_hides_deleted_members(): void
    {
        Member::factory()->create(['name' => 'Kedua', 'sort_order' => 2]);
        Member::factory()->create(['name' => 'Pertama', 'sort_order' => 1]);
        Member::factory()->create(['name' => 'Dihapus'])->delete();

        $names = collect($this->getJson('/api/members')->assertOk()->json('data'))->pluck('name')->all();

        $this->assertSame(['Pertama', 'Kedua'], $names);
    }

    public function test_member_shape_matches_the_frontend(): void
    {
        Member::factory()->unavailable()->create([
            'name' => 'Fathin Abrar',
            'role' => 'Fullstack Developer',
            'role_key' => 'fullstack',
            'tone' => 'lime',
            'skills' => [['name' => 'Vue.js', 'level' => 90]],
            'socials' => ['github' => 'fathin'],
        ]);

        $this->getJson('/api/members')
            ->assertOk()
            ->assertJsonPath('data.0.slug', 'fathin-abrar')
            ->assertJsonPath('data.0.role_key', 'fullstack')
            ->assertJsonPath('data.0.tone', 'lime')
            ->assertJsonPath('data.0.available', false)
            ->assertJsonPath('data.0.skills.0.name', 'Vue.js')
            ->assertJsonPath('data.0.socials.github', 'fathin')
            ->assertJsonPath('data.0.project_count', 0)
            ->assertJsonMissingPath('data.0.experiences');
    }

    public function test_project_count_only_counts_published_projects(): void
    {
        $member = Member::factory()->create();
        $member->projects()->attach(Project::factory()->create());
        $member->projects()->attach(Project::factory()->draft()->create());

        $this->getJson('/api/members')->assertJsonPath('data.0.project_count', 1);
    }

    public function test_profile_has_experiences_and_only_published_projects(): void
    {
        $member = Member::factory()->create(['name' => 'Yudi']);
        $member->experiences()->create(['period' => '2026', 'title' => 'Desainer', 'org' => "3's Studio", 'sort_order' => 1]);
        $member->experiences()->create(['period' => '2025', 'title' => 'Magang', 'org' => 'Studio Lain', 'sort_order' => 0]);
        $member->projects()->attach(Project::factory()->create(['title' => 'Terbit']), ['contribution' => 'Desain']);
        $member->projects()->attach(Project::factory()->draft()->create(['title' => 'Draf']));

        $this->getJson('/api/members/yudi')
            ->assertOk()
            ->assertJsonPath('data.name', 'Yudi')
            ->assertJsonPath('data.experiences.0.title', 'Magang')
            ->assertJsonPath('data.experiences.1.title', 'Desainer')
            ->assertJsonCount(1, 'data.projects')
            ->assertJsonPath('data.projects.0.title', 'Terbit')
            ->assertJsonPath('data.projects.0.contribution', 'Desain')
            ->assertJsonMissingPath('data.projects.0.status');
    }

    public function test_unknown_or_deleted_member_returns_404(): void
    {
        Member::factory()->create(['name' => 'Lama'])->delete();

        $this->getJson('/api/members/lama')
            ->assertNotFound()
            ->assertJsonPath('message', 'Anggota tidak ditemukan.');
        $this->getJson('/api/members/tidak-ada')->assertNotFound();
    }
}
