<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Member;
use App\Models\Project;
use Illuminate\Database\Seeder;

class ProjectSeeder extends Seeder
{
    /**
     * Isi kategori dan proyek dari database/seeders/data/projects.php.
     * Jalankan setelah MemberSeeder agar anggota proyek bisa dihubungkan.
     * Aman dijalankan berulang: proyek dicocokkan lewat slug.
     */
    public function run(): void
    {
        $rows = require database_path('seeders/data/projects.php');
        $memberIds = Member::pluck('id', 'slug');

        foreach ($rows as $order => $row) {
            $category = Category::firstOrCreate(['name' => $row['category']]);

            $project = Project::withTrashed()->updateOrCreate(
                ['slug' => $row['slug']],
                [
                    ...collect($row)->except(['slug', 'category', 'members'])->all(),
                    'category_id' => $category->id,
                    'sort_order' => $order,
                ],
            );

            if ($project->trashed()) {
                $project->restore();
            }

            $pivot = [];
            foreach (array_keys($row['members'] ?? []) as $i => $slug) {
                if ($memberIds->has($slug)) {
                    $pivot[$memberIds[$slug]] = ['contribution' => $row['members'][$slug], 'sort_order' => $i];
                }
            }
            $project->members()->sync($pivot);
        }
    }
}
