<?php

namespace App\Models;

use Database\Factories\MessageFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class Message extends Model
{
    /** @use HasFactory<MessageFactory> */
    use HasFactory, SoftDeletes;

    public const STATUS_SENT = 'sent';

    public const STATUS_READ = 'read';

    public const STATUS_REPLIED = 'replied';

    public const STATUSES = [
        self::STATUS_SENT,
        self::STATUS_READ,
        self::STATUS_REPLIED,
    ];

    public const NEEDS = [
        'Website',
        'Aplikasi mobile',
        'UI/UX',
        'API / backend',
        'Lainnya',
    ];

    protected $fillable = [
        'reference',
        'to_member_id',
        'name',
        'email',
        'phone',
        'need',
        'body',
        'status',
        'reply',
        'read_at',
        'replied_at',
    ];

    protected function casts(): array
    {
        return [
            'to_member_id' => 'integer',
            'read_at' => 'datetime',
            'replied_at' => 'datetime',
        ];
    }

    public function toMember(): BelongsTo
    {
        return $this->belongsTo(Member::class, 'to_member_id')->withTrashed();
    }

    /**
     * Buat nomor referensi unik berformat MSG-YY-xxxx (mis. MSG-26-0001).
     */
    public static function generateReference(): string
    {
        $year = now()->format('y');
        $prefix = "MSG-{$year}-";
        $seq = ((int) static::withTrashed()->max('id')) + 1;

        do {
            $candidate = $prefix.str_pad((string) $seq, 4, '0', STR_PAD_LEFT);
            $seq++;
        } while (static::withTrashed()->where('reference', $candidate)->exists());

        return $candidate;
    }
}
