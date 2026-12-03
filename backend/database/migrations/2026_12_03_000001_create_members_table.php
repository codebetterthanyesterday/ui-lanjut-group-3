<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Anggota tim yang tampil di halaman Tim dan profil /team/{slug}.
     */
    public function up(): void
    {
        Schema::create('members', function (Blueprint $table) {
            $table->id();
            $table->string('slug')->unique();
            $table->string('name');
            $table->string('role');
            // Kunci filter di halaman Tim: frontend, backend, uiux, fullstack, qa.
            $table->string('role_key', 20)->index();
            $table->string('bio')->nullable();
            $table->text('about')->nullable();
            $table->string('city')->nullable();
            $table->string('email')->nullable();
            // Relasi ke tabel media dipasang di E4-02 (API media).
            $table->unsignedBigInteger('photo_media_id')->nullable()->index();
            // Warna pita anggota: blue, sage, lime.
            $table->string('tone', 10)->default('blue');
            $table->boolean('is_available')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            // [{"name": "Vue.js", "level": 90}, ...]
            $table->json('skills')->nullable();
            // {"github": "...", "linkedin": "...", "instagram": "...", "website": "..."}
            $table->json('socials')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('member_experiences', function (Blueprint $table) {
            $table->id();
            $table->foreignId('member_id')->constrained()->cascadeOnDelete();
            $table->string('period', 40);
            $table->string('title');
            $table->string('org');
            $table->text('description')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('member_experiences');
        Schema::dropIfExists('members');
    }
};
