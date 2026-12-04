<?php

namespace App\Models\Concerns;

use Illuminate\Support\Str;

/**
 * Slug otomatis dari kolom judul/nama bila slug dikosongkan.
 * Model menentukan kolom sumbernya lewat slugSource(); slug dijamin unik,
 * bentrokan diberi akhiran -2, -3, dst.
 */
trait HasSlug
{
    public static function bootHasSlug(): void
    {
        static::saving(function ($model) {
            $base = Str::slug($model->slug ?: $model->{$model->slugSource()});
            $model->slug = $model->uniqueSlug($base !== '' ? $base : Str::lower(Str::random(6)));
        });
    }

    abstract protected function slugSource(): string;

    protected function uniqueSlug(string $base): string
    {
        $slug = $base;
        $n = 2;

        while ($this->slugTaken($slug)) {
            $slug = "{$base}-{$n}";
            $n++;
        }

        return $slug;
    }

    private function slugTaken(string $slug): bool
    {
        $query = static::query()->where('slug', $slug);

        if (method_exists($this, 'bootSoftDeletes')) {
            $query->withTrashed();
        }

        if ($this->exists) {
            $query->whereKeyNot($this->getKey());
        }

        return $query->exists();
    }
}
