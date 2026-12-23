<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Tempat Sampah media: berkas yang dihapus bisa dipulihkan selama 30 hari. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('media', fn (Blueprint $table) => $table->softDeletes());
    }

    public function down(): void
    {
        Schema::table('media', fn (Blueprint $table) => $table->dropSoftDeletes());
    }
};
