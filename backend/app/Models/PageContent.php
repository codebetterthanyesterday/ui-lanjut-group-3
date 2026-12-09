<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Konten satu halaman pengunjung. `draft` hanya terlihat di CMS, `published` yang dilayani API publik.
 */
class PageContent extends Model
{
    /** Halaman yang bisa dikelola, berurutan seperti di daftar CMS. */
    public const KEYS = [
        'global',
        'home',
        'about',
        'team',
        'member-detail',
        'projects',
        'project-detail',
        'contact',
        'not-found',
    ];

    /** Grup site_settings lama (E2-08) => [kunci halaman, nama seksi], agar /api/site-settings tetap jalan. */
    public const LEGACY_SETTINGS = [
        'hero' => ['home', 'hero'],
        'about' => ['about', 'intro'],
        'contact' => ['global', 'contact'],
        'social' => ['global', 'social'],
        'seo' => ['global', 'seo'],
    ];

    protected $fillable = ['key', 'draft', 'published', 'published_at', 'updated_by'];

    protected function casts(): array
    {
        return [
            'draft' => 'array',
            'published' => 'array',
            'published_at' => 'datetime',
        ];
    }

    public function editor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    /** Baris halaman, atau model baru (belum tersimpan) bila halaman itu belum pernah diubah. */
    public static function forKey(string $key): self
    {
        return static::firstOrNew(['key' => $key]);
    }

    public function hasDraft(): bool
    {
        return $this->draft !== null;
    }

    /** Pindahkan draf ke versi terbit lalu kosongkan draf. */
    public function publish(?User $user): void
    {
        $this->published = $this->draft;
        $this->draft = null;
        $this->published_at = now();
        $this->updated_by = $user?->id;
        $this->save();
    }
}
