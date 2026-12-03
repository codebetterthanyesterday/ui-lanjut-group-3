<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Katalog karya: kategori, proyek, dan anggota yang mengerjakan tiap proyek.
     */
    public function up(): void
    {
        Schema::create('categories', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->timestamps();
        });

        Schema::create('projects', function (Blueprint $table) {
            $table->id();
            $table->string('slug')->unique();
            $table->string('title');
            $table->string('summary')->nullable();
            // Cerita proyek dalam Markdown.
            $table->text('body')->nullable();
            $table->foreignId('category_id')->nullable()->constrained()->nullOnDelete();
            $table->unsignedSmallInteger('year')->nullable();
            $table->string('client')->nullable();
            // draft: hanya terlihat di CMS, published: tampil publik, archived: disimpan.
            $table->string('status', 12)->default('draft')->index();
            $table->boolean('is_featured')->default(false)->index();
            $table->unsignedInteger('sort_order')->default(0);
            // Warna kartu & ilustrasi: blue, sage, lime.
            $table->string('tone', 10)->default('blue');
            // Relasi ke tabel media dipasang di E4-02 (API media).
            $table->unsignedBigInteger('cover_media_id')->nullable()->index();
            $table->json('highlights')->nullable();
            $table->json('stack')->nullable();
            $table->string('seo_title')->nullable();
            $table->string('seo_description')->nullable();
            $table->timestamp('published_at')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('project_member', function (Blueprint $table) {
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->foreignId('member_id')->constrained()->cascadeOnDelete();
            // Peran anggota di proyek ini, mis. "Frontend & API".
            $table->string('contribution')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->primary(['project_id', 'member_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('project_member');
        Schema::dropIfExists('projects');
        Schema::dropIfExists('categories');
    }
};
