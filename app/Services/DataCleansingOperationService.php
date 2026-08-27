<?php

namespace App\Services;

use App\Models\DataCleansingOperation;
use App\Models\DocumentSheet;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class DataCleansingOperationService
{
    private const ACTIVE_STATUSES = [
        DataCleansingOperation::STATUS_QUEUED,
        DataCleansingOperation::STATUS_SNAPSHOTTING,
        DataCleansingOperation::STATUS_PROCESSING,
    ];

    public function start(
        int $userId,
        int $sheetId,
        string $action,
        string $column,
        ?string $defaultValue = null,
    ): DataCleansingOperation {
        return DB::transaction(function () use ($userId, $sheetId, $action, $column, $defaultValue) {
            $sheet = DocumentSheet::query()
                ->whereHas('document', fn ($query) => $query->where('user_id', $userId))
                ->lockForUpdate()
                ->findOrFail($sheetId);

            $activeOperation = DataCleansingOperation::query()
                ->where('sheet_id', $sheet->id)
                ->whereIn('status', self::ACTIVE_STATUSES)
                ->latest('id')
                ->first();

            if ($activeOperation) {
                throw ValidationException::withMessages([
                    'sheet' => ['توجد عملية تنظيف جارية لهذه الورقة.'],
                ]);
            }

            $firstRow = $sheet->dataRows()->orderBy('id')->first(['data']);
            if ($firstRow && ! array_key_exists($column, $firstRow->data)) {
                throw ValidationException::withMessages([
                    'column' => ['العمود المحدد غير موجود في الورقة الحالية.'],
                ]);
            }

            $uuid = (string) Str::uuid();
            $operation = DataCleansingOperation::create([
                'uuid' => $uuid,
                'user_id' => $userId,
                'sheet_id' => $sheet->id,
                'action' => $action,
                'column' => $column,
                'default_value' => $defaultValue,
                'snapshot_name' => 'cleanse_'.$uuid,
                'status' => DataCleansingOperation::STATUS_QUEUED,
                'total_rows' => $sheet->dataRows()->count(),
                'batch_size' => 250,
            ]);

            $sheet->update(['status' => 'cleaning']);

            return $operation;
        }, 3);
    }
}
