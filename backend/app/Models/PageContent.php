<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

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

    protected $fillable = ['key', 'draft', 'published', 'published_at', 'scheduled_at', 'scheduled_by', 'updated_by'];

    protected function casts(): array
    {
        return [
            'draft' => 'array',
            'published' => 'array',
            'published_at' => 'datetime',
            'scheduled_at' => 'datetime',
        ];
    }

    public function editor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public function scheduler(): BelongsTo
    {
        return $this->belongsTo(User::class, 'scheduled_by');
    }

    public function revisions(): HasMany
    {
        return $this->hasMany(PageRevision::class, 'page_key', 'key')->latest('id');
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

    public function isScheduled(): bool
    {
        return $this->scheduled_at !== null;
    }

    /** Jadwalkan draf terbit otomatis pada waktu tertentu (E9-21). */
    public function schedule(\DateTimeInterface $at, ?User $user): void
    {
        $this->scheduled_at = $at;
        $this->scheduled_by = $user?->id;
        $this->save();
    }

    /** Batalkan jadwal terbit. Draf tetap ada. */
    public function cancelSchedule(): void
    {
        $this->scheduled_at = null;
        $this->scheduled_by = null;
        $this->save();
    }

    /**
     * Terbitkan semua halaman yang jadwalnya sudah lewat (E9-21).
     * Dipanggil oleh perintah `pages:publish-scheduled` (scheduler tiap menit) dan
     * di awal endpoint baca konten, supaya demo lokal tetap jalan tanpa cron.
     *
     * @return list<string> kunci halaman yang diterbitkan
     */
    public static function publishDue(): array
    {
        $published = [];
        $due = static::with('scheduler')
            ->whereNotNull('scheduled_at')
            ->where('scheduled_at', '<=', now())
            ->get();

        foreach ($due as $page) {
            if ($page->hasDraft()) {
                $page->publish($page->scheduler);
                $published[] = $page->key;
            } else {
                // Draf sudah dibuang lewat jalur lain: jadwalnya tidak berarti lagi.
                $page->cancelSchedule();
            }
        }

        return $published;
    }

    /** Pindahkan draf ke versi terbit lalu kosongkan draf dan jadwal, dan catat sebagai revisi. */
    public function publish(?User $user): void
    {
        DB::transaction(function () use ($user): void {
            $this->published = $this->draft;
            $this->draft = null;
            $this->scheduled_at = null;
            $this->scheduled_by = null;
            $this->published_at = now();
            $this->updated_by = $user?->id;
            $this->save();
            $this->recordRevision($user);
        });
    }

    /** Salin versi terbit saat ini ke riwayat, lalu pangkas sampai PageRevision::LIMIT. */
    public function recordRevision(?User $user): PageRevision
    {
        $revision = PageRevision::create([
            'page_key' => $this->key,
            'content' => $this->published ?? [],
            'published_by' => $user?->id,
        ]);

        $keep = PageRevision::where('page_key', $this->key)
            ->latest('id')
            ->limit(PageRevision::LIMIT)
            ->pluck('id');
        PageRevision::where('page_key', $this->key)->whereNotIn('id', $keep)->delete();

        return $revision;
    }

    /** Isi draf dengan konten revisi lama. Situs publik baru berubah setelah diterbitkan. */
    public function restore(PageRevision $revision, ?User $user): void
    {
        $this->draft = $revision->content;
        $this->updated_by = $user?->id;
        $this->save();
    }
}
