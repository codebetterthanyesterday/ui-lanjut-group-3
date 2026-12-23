<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;

class Media extends Model
{
    use SoftDeletes;

    /** Lama media berada di Tempat Sampah sebelum berkasnya dihapus permanen. */
    public const TRASH_DAYS = 30;

    protected $table = 'media';

    protected $fillable = [
        'disk',
        'path',
        'original_name',
        'mime_type',
        'size',
        'alt_text',
        'width',
        'height',
    ];

    protected function casts(): array
    {
        return [
            'size' => 'integer',
            'width' => 'integer',
            'height' => 'integer',
        ];
    }

    public function getUrlAttribute(): string
    {
        if ($this->user_id) {
            return request()->is('api/member/*', 'api/admin/*') ? URL::temporarySignedRoute('portfolio.file', now()->addHour(), ['media' => $this->id]) : route('portfolio.file', $this->id);
        }

        return Storage::disk($this->disk)->url($this->path);
    }

    /**
     * Bentuk gambar untuk API publik (E10): {id, url, alt, width, height}.
     * Bila alt_text kosong, dipakai $fallbackAlt (mis. judul proyek).
     *
     * @return array{id: int, url: string, alt: ?string, width: ?int, height: ?int}
     */
    public function toImage(?string $fallbackAlt = null): array
    {
        return [
            'id' => $this->id,
            'url' => $this->url,
            'alt' => filled($this->alt_text) ? $this->alt_text : $fallbackAlt,
            'width' => $this->width,
            'height' => $this->height,
        ];
    }
}
