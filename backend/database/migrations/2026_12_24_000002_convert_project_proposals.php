<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * Usulan yang masih menunggu menjadi proyek berstatus ditinjau, dengan pengusul sebagai ketua.
 * Usulan yang sudah dijawab tetap disimpan sebagai riwayat.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('project_proposals', fn (Blueprint $t) => $t->foreignId('project_id')->nullable()->constrained()->nullOnDelete());

        DB::transaction(function () {
            $order = (int) DB::table('projects')->max('sort_order');
            $proposals = DB::table('project_proposals')->where('status', 'pending')
                ->whereIn('member_id', DB::table('members')->whereNull('deleted_at')->select('id'))
                ->orderBy('id')->get();
            foreach ($proposals as $proposal) {
                $now = now();
                $stamps = ['created_at' => $proposal->created_at, 'updated_at' => $now];
                $projectId = DB::table('projects')->insertGetId($stamps + [
                    'title' => $proposal->title,
                    'slug' => $this->slug($proposal->title),
                    'body' => $proposal->summary,
                    'status' => 'draft',
                    'tone' => 'blue',
                    'sort_order' => ++$order,
                    'lead_member_id' => $proposal->member_id,
                ]);
                DB::table('project_member')->insert(['project_id' => $projectId, 'member_id' => $proposal->member_id, 'status' => 'accepted']);
                DB::table('project_reviews')->insert($stamps + ['project_id' => $projectId, 'user_id' => $proposal->user_id, 'kind' => 'publish', 'status' => 'pending']);
                DB::table('project_proposals')->where('id', $proposal->id)->update(['status' => 'converted', 'project_id' => $projectId]);
            }
        });
    }

    /** Proyek yang belum disentuh dikembalikan menjadi usulan; yang sudah diolah dipertahankan. */
    public function down(): void
    {
        DB::transaction(function () {
            foreach (DB::table('project_proposals')->where('status', 'converted')->get() as $proposal) {
                $untouched = DB::table('projects')->where('id', $proposal->project_id)->where('version', 1)->where('status', 'draft')
                    ->whereExists(fn ($q) => $q->from('project_reviews')->whereColumn('project_id', 'projects.id')->where('status', 'pending'))
                    ->delete();
                DB::table('project_proposals')->where('id', $proposal->id)->update(['status' => $untouched ? 'pending' : 'accepted']);
            }
        });
        Schema::table('project_proposals', fn (Blueprint $t) => $t->dropConstrainedForeignId('project_id'));
    }

    private function slug(string $title): string
    {
        $base = Str::limit(Str::slug($title) ?: 'proyek', 140, '');
        for ($slug = $base, $n = 2; DB::table('projects')->where('slug', $slug)->exists(); $n++) {
            $slug = "$base-$n";
        }

        return $slug;
    }
};
