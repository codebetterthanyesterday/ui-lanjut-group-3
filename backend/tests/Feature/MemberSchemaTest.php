<?php

namespace Tests\Feature;

use App\Models\Member;
use Database\Seeders\MemberSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MemberSchemaTest extends TestCase
{
    use RefreshDatabase;

    public function test_seeder_fills_the_team_and_can_run_twice(): void
    {
        $this->seed(MemberSeeder::class);
        $this->seed(MemberSeeder::class);

        $rows = require database_path('seeders/data/members.php');
        $this->assertSame(count($rows), Member::count());

        $first = Member::ordered()->first();
        $this->assertSame($rows[0]['slug'], $first->slug);
        $this->assertSame(
            array_map(fn (array $skill) => ['name' => $skill[0], 'level' => $skill[1]], $rows[0]['skills']),
            $first->skills,
        );
        $this->assertCount(count($rows[0]['experiences']), $first->experiences);
    }

    public function test_seeder_restores_a_deleted_member(): void
    {
        $this->seed(MemberSeeder::class);
        Member::first()->delete();

        $this->seed(MemberSeeder::class);

        $this->assertSame(0, Member::onlyTrashed()->count());
    }

    public function test_slug_is_generated_from_name_and_kept_unique(): void
    {
        $a = Member::factory()->create(['name' => 'Sekar Ayu']);
        $b = Member::factory()->create(['name' => 'Sekar Ayu']);
        $a->delete();
        $c = Member::factory()->create(['name' => 'Sekar Ayu']);

        $this->assertSame('sekar-ayu', $a->slug);
        $this->assertSame('sekar-ayu-2', $b->slug);
        $this->assertSame('sekar-ayu-3', $c->slug);
    }

    public function test_slug_stays_when_name_changes(): void
    {
        $member = Member::factory()->create(['name' => 'Raka']);
        $member->update(['name' => 'Raka Pratama']);

        $this->assertSame('raka', $member->fresh()->slug);
    }

    public function test_deleting_a_member_removes_experiences_only_when_forced(): void
    {
        $member = Member::factory()->create();
        $member->experiences()->create(['period' => '2026', 'title' => 'Dev', 'org' => 'Tim']);

        $member->delete();
        $this->assertDatabaseCount('member_experiences', 1);

        $member->forceDelete();
        $this->assertDatabaseCount('member_experiences', 0);
    }
}
