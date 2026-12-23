<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Proses bisnis proyek: ketua, konfirmasi kontributor, tinjauan admin, dan riwayat versi.
 * Hanya menambah; proyek lama tetap dikelola admin sampai ketuanya ditunjuk.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('projects', function (Blueprint $t) {
            $t->foreignId('lead_member_id')->nullable()->constrained('members')->nullOnDelete();
            // Calon ketua yang belum menyetujui serah terima.
            $t->foreignId('next_lead_member_id')->nullable()->constrained('members')->nullOnDelete();
            $t->unsignedInteger('version')->default(1);
            // Perubahan ketua atas proyek terbit; versi terbit tidak berubah sampai disetujui.
            $t->json('draft')->nullable();
            $t->unsignedInteger('draft_version')->default(0);
            $t->unsignedInteger('draft_base')->nullable();
        });
        // Kontributor yang sudah tercantum dianggap menerima.
        Schema::table('project_member', fn (Blueprint $t) => $t->string('status', 12)->default('accepted'));
        Schema::create('project_reviews', function (Blueprint $t) {
            $t->id();
            $t->foreignId('project_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignId('reviewer_id')->nullable()->constrained('users')->nullOnDelete();
            $t->string('kind', 12);
            $t->string('status', 12)->default('pending')->index();
            $t->text('note')->nullable();
            $t->timestamp('reviewed_at')->nullable();
            $t->timestamps();
        });
        Schema::create('project_revisions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('project_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $t->json('content');
            $t->timestamp('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('project_revisions');
        Schema::dropIfExists('project_reviews');
        Schema::table('project_member', fn (Blueprint $t) => $t->dropColumn('status'));
        Schema::table('projects', function (Blueprint $t) {
            $t->dropConstrainedForeignId('lead_member_id');
            $t->dropConstrainedForeignId('next_lead_member_id');
            $t->dropColumn(['version', 'draft', 'draft_version', 'draft_base']);
        });
    }
};
