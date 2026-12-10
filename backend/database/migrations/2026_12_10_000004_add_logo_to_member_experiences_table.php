<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Logo organisasi di pengalaman anggota (E10-06). Media yang dihapus -> logo kosong (placeholder).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('member_experiences', function (Blueprint $table): void {
            $table->foreignId('logo_media_id')->nullable()->after('description')
                ->constrained('media')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('member_experiences', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('logo_media_id');
        });
    }
};
