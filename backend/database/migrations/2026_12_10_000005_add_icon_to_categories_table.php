<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Kelola kategori proyek beserta ikon (E10-07): ikon dari pustaka Media dan urutan tampil.
 * Media yang dihapus -> ikon kosong (frontend memakai placeholder huruf awal).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('categories', function (Blueprint $table): void {
            $table->foreignId('icon_media_id')->nullable()->after('slug')
                ->constrained('media')->nullOnDelete();
            $table->unsignedSmallInteger('sort_order')->default(0)->after('icon_media_id');
        });
    }

    public function down(): void
    {
        Schema::table('categories', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('icon_media_id');
            $table->dropColumn('sort_order');
        });
    }
};
