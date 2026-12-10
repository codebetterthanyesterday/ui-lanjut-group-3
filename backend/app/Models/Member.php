<?php

namespace App\Models;

use App\Models\Concerns\HasSlug;
use Database\Factories\MemberFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Member extends Model
{
    /** @use HasFactory<MemberFactory> */
    use HasFactory, HasSlug, SoftDeletes;

    public const ROLE_KEYS = ['frontend', 'backend', 'uiux', 'fullstack', 'qa'];

    public const TONES = ['blue', 'sage', 'lime'];

    protected $fillable = [
        'slug',
        'name',
        'role',
        'role_key',
        'bio',
        'about',
        'city',
        'email',
        'photo_media_id',
        'tone',
        'is_available',
        'sort_order',
        'skills',
        'socials',
    ];

    protected function casts(): array
    {
        return [
            'is_available' => 'boolean',
            'sort_order' => 'integer',
            'skills' => 'array',
            'socials' => 'array',
        ];
    }

    protected function slugSource(): string
    {
        return 'name';
    }

    public function experiences(): HasMany
    {
        return $this->hasMany(MemberExperience::class)->orderBy('sort_order');
    }

    /** Foto anggota dari pustaka Media (disiapkan untuk E10-02). */
    public function photo(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'photo_media_id');
    }

    public function projects(): BelongsToMany
    {
        return $this->belongsToMany(Project::class, 'project_member')->withPivot(['contribution', 'sort_order']);
    }

    /** Urutan tampil di halaman Tim. */
    public function scopeOrdered(Builder $query): Builder
    {
        return $query->orderBy('sort_order')->orderBy('name');
    }
}
