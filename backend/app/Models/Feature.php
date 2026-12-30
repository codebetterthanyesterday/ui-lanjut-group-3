<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Sakelar satu fitur aplikasi, diatur admin dari halaman Pengaturan.
 */
class Feature extends Model
{
    /** Fitur yang dikenal beserta nilai bawaannya. */
    public const DEFAULTS = [
        'presentation' => false,
    ];

    protected $primaryKey = 'key';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = ['key', 'enabled', 'updated_by'];

    protected function casts(): array
    {
        return ['enabled' => 'boolean'];
    }

    /** @return array<string, bool> keadaan semua fitur yang dikenal */
    public static function states(): array
    {
        $saved = static::whereIn('key', array_keys(self::DEFAULTS))->pluck('enabled', 'key')->all();

        return [...self::DEFAULTS, ...$saved];
    }
}
