<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Satu pengajuan ketua kepada admin, beserta keputusan dan catatannya. */
class ProjectReview extends Model
{
    /** Terbit pertama, perubahan isi, atau terbit kembali dari arsip. */
    public const KIND_PUBLISH = 'publish';

    /** Penarikan proyek terbit ke arsip. */
    public const KIND_ARCHIVE = 'archive';

    public const KINDS = [self::KIND_PUBLISH, self::KIND_ARCHIVE];

    public const STATUS_PENDING = 'pending';

    public const STATUS_APPROVED = 'approved';

    public const STATUS_RETURNED = 'returned';

    public const STATUS_CANCELLED = 'cancelled';

    protected $fillable = ['user_id', 'reviewer_id', 'kind', 'status', 'note', 'reviewed_at'];

    protected function casts(): array
    {
        return ['reviewed_at' => 'datetime'];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function submitter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function close(string $status, ?string $note = null): void
    {
        $this->update(['status' => $status, 'note' => $note, 'reviewer_id' => auth()->id(), 'reviewed_at' => now()]);
    }
}
