<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DataCleansingOperation extends Model
{
    use HasFactory;

    public const STATUS_QUEUED = 'queued';
    public const STATUS_SNAPSHOTTING = 'snapshotting';
    public const STATUS_PROCESSING = 'processing';
    public const STATUS_COMPLETED = 'completed';
    public const STATUS_FAILED = 'failed';
    public const STATUS_CANCELLED = 'cancelled';

    protected $fillable = [
        'uuid',
        'user_id',
        'sheet_id',
        'action',
        'column',
        'default_value',
        'snapshot_name',
        'status',
        'total_rows',
        'processed_rows',
        'affected_rows',
        'snapshot_processed_rows',
        'snapshot_last_row_id',
        'last_row_id',
        'batch_size',
        'error_code',
        'error_message',
        'started_at',
        'completed_at',
    ];

    protected function casts(): array
    {
        return [
            'started_at' => 'datetime',
            'completed_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function sheet(): BelongsTo
    {
        return $this->belongsTo(DocumentSheet::class);
    }

    public function isActive(): bool
    {
        return in_array($this->status, [
            self::STATUS_QUEUED,
            self::STATUS_SNAPSHOTTING,
            self::STATUS_PROCESSING,
        ], true);
    }

    public function progressPercent(): int
    {
        if ($this->status === self::STATUS_COMPLETED) {
            return 100;
        }

        if ($this->total_rows === 0) {
            return 0;
        }

        if ($this->status === self::STATUS_SNAPSHOTTING) {
            return min(10, (int) floor(($this->snapshot_processed_rows / $this->total_rows) * 10));
        }

        return min(99, 10 + (int) floor(($this->processed_rows / $this->total_rows) * 90));
    }
}
