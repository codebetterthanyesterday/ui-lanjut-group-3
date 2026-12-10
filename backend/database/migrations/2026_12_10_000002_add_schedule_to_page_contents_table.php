<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Jadwal terbit otomatis (E9-21): draf diterbitkan sendiri saat scheduled_at sudah lewat.
 * scheduled_by dicatat sebagai penerbit di riwayat revisi.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('page_contents', function (Blueprint $table): void {
            $table->timestamp('scheduled_at')->nullable()->after('published_at');
            $table->foreignId('scheduled_by')->nullable()->after('scheduled_at')
                ->constrained('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('page_contents', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('scheduled_by');
            $table->dropColumn('scheduled_at');
        });
    }
};
