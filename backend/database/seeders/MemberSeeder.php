<?php

namespace Database\Seeders;

use App\Models\Member;
use Illuminate\Database\Seeder;

class MemberSeeder extends Seeder
{
    /**
     * Isi tabel anggota dari database/seeders/data/members.php.
     * Aman dijalankan berulang: anggota dicocokkan lewat slug, pengalaman diganti.
     */
    public function run(): void
    {
        $rows = require database_path('seeders/data/members.php');

        foreach ($rows as $order => $row) {
            $member = Member::withTrashed()->updateOrCreate(
                ['slug' => $row['slug']],
                [
                    ...collect($row)->except(['slug', 'skills', 'experiences'])->all(),
                    'skills' => array_map(
                        fn (array $skill) => ['name' => $skill[0], 'level' => $skill[1]],
                        $row['skills'] ?? [],
                    ),
                    'sort_order' => $order,
                ],
            );

            if ($member->trashed()) {
                $member->restore();
            }

            $member->experiences()->delete();
            foreach ($row['experiences'] ?? [] as $i => [$period, $title, $org, $description]) {
                $member->experiences()->create([
                    'period' => $period,
                    'title' => $title,
                    'org' => $org,
                    'description' => $description,
                    'sort_order' => $i,
                ]);
            }
        }
    }
}
