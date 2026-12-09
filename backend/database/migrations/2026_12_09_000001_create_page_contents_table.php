<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Konten halaman pengunjung untuk CMS Tampilan (E9-01).
 * Satu baris per halaman dengan dua salinan JSON: draft (sedang diedit) dan published (dilihat pengunjung).
 * Isi site_settings (E2-08) dipindah ke halaman global, home, dan about, lalu tabel lamanya dihapus.
 */
return new class extends Migration
{
    /** Grup site_settings lama => [kunci halaman, nama seksi]. Sama dengan PageContent::LEGACY_SETTINGS. */
    private const LEGACY = [
        'hero' => ['home', 'hero'],
        'about' => ['about', 'intro'],
        'contact' => ['global', 'contact'],
        'social' => ['global', 'social'],
        'seo' => ['global', 'seo'],
    ];

    public function up(): void
    {
        Schema::create('page_contents', function (Blueprint $table): void {
            $table->id();
            $table->string('key', 40)->unique();
            $table->json('draft')->nullable();
            $table->json('published')->nullable();
            $table->timestamp('published_at')->nullable();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        if (! Schema::hasTable('site_settings')) {
            return;
        }

        $legacy = DB::table('site_settings')->where('id', 1)->value('content');
        $settings = $legacy ? json_decode($legacy, true) : [];
        $pages = [];

        foreach (self::LEGACY as $group => [$page, $section]) {
            if (is_array($settings) && array_key_exists($group, $settings)) {
                $pages[$page][$section] = $settings[$group];
            }
        }

        $now = now();
        foreach ($pages as $key => $content) {
            DB::table('page_contents')->insert([
                'key' => $key,
                'published' => json_encode($content, JSON_THROW_ON_ERROR),
                'published_at' => $now,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        Schema::drop('site_settings');
    }

    public function down(): void
    {
        Schema::create('site_settings', function (Blueprint $table): void {
            $table->unsignedTinyInteger('id')->primary();
            $table->json('content');
        });

        $settings = [];
        foreach (self::LEGACY as $group => [$page, $section]) {
            $published = DB::table('page_contents')->where('key', $page)->value('published');
            $content = $published ? json_decode($published, true) : [];
            if (is_array($content) && array_key_exists($section, $content)) {
                $settings[$group] = $content[$section];
            }
        }

        if ($settings !== []) {
            DB::table('site_settings')->insert([
                'id' => 1,
                'content' => json_encode($settings, JSON_THROW_ON_ERROR),
            ]);
        }

        Schema::dropIfExists('page_contents');
    }
};
