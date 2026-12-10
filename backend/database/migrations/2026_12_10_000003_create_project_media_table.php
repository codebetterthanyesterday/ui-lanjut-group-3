<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Galeri proyek (E10-03): gambar dari pustaka Media dengan urutan dan keterangan.
 * Media yang dihapus otomatis keluar dari galeri (cascade), begitu pula proyek yang dihapus permanen.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('project_media', function (Blueprint $table): void {
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->foreignId('media_id')->constrained('media')->cascadeOnDelete();
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->string('caption', 160)->nullable();
            $table->timestamps();

            $table->primary(['project_id', 'media_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('project_media');
    }
};
