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

    /** Tanpa 0, O, 1, I, dan L supaya nomor tiket tidak salah baca saat diketik ulang. */
    private const REFERENCE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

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
     * Buat nomor referensi unik berformat MSG-YY-XXXXXX (mis. MSG-26-K7P2QX).
     * Kodenya acak, bukan nomor urut, supaya tiket orang lain tidak bisa ditebak.
     */
    public static function generateReference(): string
    {
        do {
            $candidate = 'MSG-'.now()->format('y').'-';
            for ($i = 0; $i < 6; $i++) {
                $candidate .= self::REFERENCE_CHARS[random_int(0, strlen(self::REFERENCE_CHARS) - 1)];
            }
        } while (static::withTrashed()->where('reference', $candidate)->exists());

        return $candidate;
    }
}
