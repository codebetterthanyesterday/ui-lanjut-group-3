<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Salinan versi terbit sebuah halaman pada satu waktu. Revisi tidak pernah diubah,
 * hanya dibuat saat terbit dan dihapus saat melewati batas per halaman.
 */
class PageRevision extends Model
{
    /** Batas revisi per halaman; yang tertua dihapus lebih dulu. */
    public const LIMIT = 20;

    public const UPDATED_AT = null;

    protected $fillable = ['page_key', 'content', 'published_by'];

    protected function casts(): array
    {
        return [
            'content' => 'array',
            'created_at' => 'datetime',
        ];
    }

    public function publisher(): BelongsTo
    {
        return $this->belongsTo(User::class, 'published_by');
    }
}
