<?php

namespace App\Jobs;

use App\Models\DataCleansingOperation;
use App\Models\DocumentSheet;
use App\Models\SheetData;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

class ProcessDataCleansingBatchJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;
    public int $timeout = 90;
    public array $backoff = [5, 30, 120];

    public function __construct(private readonly int $operationId)
    {
        $this->onConnection('cleaning')->onQueue('cleaning');
    }

    public function handle(): void
    {
        $operation = DataCleansingOperation::query()->findOrFail($this->operationId);

        if (! $operation->isActive()) {
            return;
        }

        $sheet = DocumentSheet::query()->findOrFail($operation->sheet_id);

        if (! $this->snapshotNextBatch($operation, $sheet)) {
            return;
        }

        $operation->refresh();

        if ($operation->status !== DataCleansingOperation::STATUS_PROCESSING) {
            return;
        }

        $rows = SheetData::query()
            ->where('sheet_id', $operation->sheet_id)
            ->when($operation->last_row_id, fn ($query) => $query->where('id', '>', $operation->last_row_id))
            ->orderBy('id')
            ->limit($operation->batch_size)
            ->get();

        if ($rows->isEmpty()) {
            $this->complete($operation, $sheet);

            return;
        }

        $this->processBatch($operation, $rows);
    }

    public function failed(Throwable $exception): void
    {
        $operation = DataCleansingOperation::query()->find($this->operationId);

        if (! $operation || ! $operation->isActive()) {
            return;
        }

        $operation->update([
            'status' => DataCleansingOperation::STATUS_FAILED,
            'error_code' => 'PROCESSING_FAILED',
            'error_message' => 'تعذر إكمال دفعة من التنظيف. يمكنك الاستئناف من آخر دفعة مكتملة.',
        ]);

        DocumentSheet::query()
            ->whereKey($operation->sheet_id)
            ->update(['status' => 'failed']);

        Log::error('Data cleansing operation permanently failed.', [
            'operation_id' => $operation->id,
            'sheet_id' => $operation->sheet_id,
            'exception' => $exception,
        ]);
    }

    /**
     * Creates the restore point in bounded units. A repeated job resumes after the
     * last copied source row instead of copying the whole sheet again.
     */
    private function snapshotNextBatch(DataCleansingOperation $operation, DocumentSheet $sheet): bool
    {
        if ($operation->status === DataCleansingOperation::STATUS_QUEUED) {
            $operation->update([
                'status' => DataCleansingOperation::STATUS_SNAPSHOTTING,
                'started_at' => now(),
            ]);
            $sheet->update(['status' => 'snapshotting']);
            $operation->refresh();
        }

        if ($operation->status !== DataCleansingOperation::STATUS_SNAPSHOTTING) {
            return $operation->status === DataCleansingOperation::STATUS_PROCESSING;
        }

        $rows = SheetData::query()
            ->where('sheet_id', $operation->sheet_id)
            ->when($operation->snapshot_last_row_id, fn ($query) => $query->where('id', '>', $operation->snapshot_last_row_id))
            ->orderBy('id')
            ->limit($operation->batch_size)
            ->get();

        if ($rows->isEmpty()) {
            $operation->update([
                'status' => DataCleansingOperation::STATUS_PROCESSING,
                'error_code' => null,
                'error_message' => null,
            ]);
            $sheet->update(['status' => 'cleaning']);

            return true;
        }

        DB::transaction(function () use ($operation, $rows): void {
            $operation = DataCleansingOperation::query()->lockForUpdate()->findOrFail($operation->id);

            if ($operation->status !== DataCleansingOperation::STATUS_SNAPSHOTTING) {
                return;
            }

            $now = now();
            $snapshotRows = $rows->map(fn (SheetData $row) => [
                'sheet_id' => $operation->sheet_id,
                'snapshot_name' => $operation->snapshot_name,
                'row_index' => $row->row_index,
                'data' => $row->getRawOriginal('data'),
                'created_at' => $now,
                'updated_at' => $now,
            ])->all();

            DB::table('sheet_data_snapshots')->insert($snapshotRows);

            $operation->update([
                'snapshot_last_row_id' => $rows->last()->id,
                'snapshot_processed_rows' => min(
                    $operation->total_rows,
                    $operation->snapshot_processed_rows + $rows->count(),
                ),
            ]);

            DB::afterCommit(fn () => self::dispatch($this->operationId));
        }, 3);

        return false;
    }

    private function processBatch(DataCleansingOperation $operation, $rows): void
    {
        DB::transaction(function () use ($operation, $rows): void {
            $operation = DataCleansingOperation::query()->lockForUpdate()->findOrFail($operation->id);

            if ($operation->status !== DataCleansingOperation::STATUS_PROCESSING) {
                return;
            }

            $affectedRows = 0;
            $seenInBatch = [];
            $lastRowId = $operation->last_row_id;

            foreach ($rows as $row) {
                $lastRowId = $row->id;

                if ($this->applyOperation($operation, $row, $seenInBatch)) {
                    $affectedRows++;
                }
            }

            $operation->update([
                'processed_rows' => min($operation->total_rows, $operation->processed_rows + $rows->count()),
                'affected_rows' => $operation->affected_rows + $affectedRows,
                'last_row_id' => $lastRowId,
            ]);

            DB::afterCommit(fn () => self::dispatch($this->operationId));
        }, 3);
    }

    private function applyOperation(DataCleansingOperation $operation, SheetData $row, array &$seenInBatch): bool
    {
        $data = $row->data;
        $column = $operation->column;
        $exists = array_key_exists($column, $data);
        $value = $data[$column] ?? null;

        return match ($operation->action) {
            'trim_spaces' => $this->trimSpaces($row, $data, $column, $value),
            'fill_nulls' => $this->fillNulls($row, $data, $column, $exists, $value, $operation->default_value),
            'remove_duplicates' => $this->removeDuplicate($operation, $row, $value, $seenInBatch),
            default => throw new \InvalidArgumentException("Unsupported cleansing action: {$operation->action}"),
        };
    }

    private function trimSpaces(SheetData $row, array $data, string $column, mixed $value): bool
    {
        if (! is_string($value)) {
            return false;
        }

        $trimmed = preg_replace('/\s+/u', ' ', trim($value));

        if ($trimmed === $value) {
            return false;
        }

        $data[$column] = $trimmed;
        $row->updateQuietly(['data' => $data]);

        return true;
    }

    private function fillNulls(
        SheetData $row,
        array $data,
        string $column,
        bool $exists,
        mixed $value,
        ?string $defaultValue,
    ): bool {
        if ($exists && $value !== null && $value !== '') {
            return false;
        }

        $data[$column] = $defaultValue;
        $row->updateQuietly(['data' => $data]);

        return true;
    }

    private function removeDuplicate(
        DataCleansingOperation $operation,
        SheetData $row,
        mixed $value,
        array &$seenInBatch,
    ): bool {
        // Preserve existing behaviour: blank values are not treated as duplicates.
        if ($value === null) {
            return false;
        }

        $valueHash = hash('sha256', get_debug_type($value).':'.json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        $isDuplicateInBatch = isset($seenInBatch[$valueHash]);

        if (! $isDuplicateInBatch) {
            $inserted = DB::table('data_cleansing_seen_values')->insertOrIgnore([
                'operation_id' => $operation->id,
                'value_hash' => $valueHash,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            if ($inserted === 1) {
                $seenInBatch[$valueHash] = true;

                return false;
            }
        }

        $row->delete();

        return true;
    }

    private function complete(DataCleansingOperation $operation, DocumentSheet $sheet): void
    {
        DB::transaction(function () use ($operation, $sheet): void {
            $operation->refresh();

            if ($operation->status !== DataCleansingOperation::STATUS_PROCESSING) {
                return;
            }

            $operation->update([
                'status' => DataCleansingOperation::STATUS_COMPLETED,
                'processed_rows' => $operation->total_rows,
                'completed_at' => now(),
                'error_code' => null,
                'error_message' => null,
            ]);
            $sheet->update(['status' => 'ready']);
        }, 3);

        DB::table('data_cleansing_seen_values')->where('operation_id', $operation->id)->delete();

        Log::info('Data cleansing operation completed.', [
            'operation_id' => $operation->id,
            'sheet_id' => $operation->sheet_id,
            'action' => $operation->action,
            'column' => $operation->column,
            'affected_rows' => $operation->affected_rows,
        ]);
    }
}
