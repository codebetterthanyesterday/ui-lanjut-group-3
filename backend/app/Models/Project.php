<?php

namespace App\Models;

use App\Models\Concerns\HasSlug;
use Database\Factories\ProjectFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Project extends Model
{
    /** @use HasFactory<ProjectFactory> */
    use HasFactory, HasSlug, SoftDeletes;

    public const STATUS_DRAFT = 'draft';

    public const STATUS_PUBLISHED = 'published';

    public const STATUS_ARCHIVED = 'archived';

    public const STATUSES = [self::STATUS_DRAFT, self::STATUS_PUBLISHED, self::STATUS_ARCHIVED];

    public const TONES = ['blue', 'sage', 'lime'];

    protected $fillable = [
        'slug',
        'title',
        'summary',
        'body',
        'category_id',
        'year',
        'client',
        'status',
        'is_featured',
        'sort_order',
        'tone',
        'cover_media_id',
        'highlights',
        'stack',
        'seo_title',
        'seo_description',
        'published_at',
    ];

    protected function casts(): array
    {
        return [
            'year' => 'integer',
            'is_featured' => 'boolean',
            'sort_order' => 'integer',
            'highlights' => 'array',
            'stack' => 'array',
            'published_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        // Catat waktu terbit pertama kali proyek berstatus Terbit.
        static::saving(function (Project $project) {
            if ($project->status === self::STATUS_PUBLISHED && $project->published_at === null) {
                $project->published_at = now();
            }
        });
    }

    protected function slugSource(): string
    {
        return 'title';
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    /** Gambar sampul dari pustaka Media (E10-01). Null bila tidak ada atau media sudah dihapus. */
    public function cover(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'cover_media_id');
    }

    /** Galeri (E10-03): gambar Media berurutan dengan keterangan. */
    public function gallery(): BelongsToMany
    {
        return $this->belongsToMany(Media::class, 'project_media')
            ->withPivot(['caption', 'sort_order'])
            ->withTimestamps()
            ->orderByPivot('sort_order');
    }

    public function members(): BelongsToMany
    {
        return $this->belongsToMany(Member::class, 'project_member')
            ->withPivot(['contribution', 'sort_order'])
            ->orderByPivot('sort_order');
    }

    /** Hanya proyek yang boleh dilihat pengunjung. */
    public function scopePublished(Builder $query): Builder
    {
        return $query->where('status', self::STATUS_PUBLISHED);
    }

    /** Unggulan dulu, lalu urutan manual, lalu tahun terbaru. */
    public function scopeOrdered(Builder $query): Builder
    {
        return $query->orderByDesc('is_featured')
            ->orderBy('sort_order')
            ->orderByDesc('year')
            ->orderBy('title');
    }
}
