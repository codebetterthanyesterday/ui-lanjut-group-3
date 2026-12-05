<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SiteSetting extends Model
{
    public const SITE_ID = 1;

    public $timestamps = false;

    public $incrementing = false;

    protected function casts(): array
    {
        return ['content' => 'array'];
    }
}
