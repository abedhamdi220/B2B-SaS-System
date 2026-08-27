<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\ProcessDataCleansingBatchJob;
use App\Models\DataCleansingOperation;
use App\Services\DataCleansingOperationService;
use App\Traits\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class DataCleansingController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly DataCleansingOperationService $operationService)
    {
    }

    public function cleanse(Request $request, int $sheetId)
    {
        $payload = $request->validate([
            'action' => ['required', 'string', 'in:trim_spaces,fill_nulls,remove_duplicates'],
            'column' => ['required', 'string', 'max:128'],
            'default_value' => ['nullable', 'required_if:action,fill_nulls', 'string', 'max:1000'],
        ]);

        $operation = $this->operationService->start(
            userId: $request->user()->id,
            sheetId: $sheetId,
            action: $payload['action'],
            column: $payload['column'],
            defaultValue: $payload['default_value'] ?? null,
        );

        ProcessDataCleansingBatchJob::dispatch($operation->id);

        return $this->successResponse([
            'operation' => $this->operationPayload($operation),
        ], 'تم بدء عملية التنظيف. يمكنك متابعة التقدم مباشرةً.', 202);
    }

    public function showOperation(Request $request, int $sheetId, string $operationUuid)
    {
        $operation = $this->operationForUser($request, $sheetId, $operationUuid);

        return $this->successResponse([
            'operation' => $this->operationPayload($operation),
        ]);
    }

    public function latestOperation(Request $request, int $sheetId)
    {
        $operation = DataCleansingOperation::query()
            ->where('sheet_id', $sheetId)
            ->where('user_id', $request->user()->id)
            ->latest('id')
            ->first();

        return $this->successResponse([
            'operation' => $operation ? $this->operationPayload($operation) : null,
        ]);
    }

    public function resume(Request $request, int $sheetId, string $operationUuid)
    {
        $operation = DB::transaction(function () use ($request, $sheetId, $operationUuid) {
            $operation = $this->operationForUser($request, $sheetId, $operationUuid, true);

            if ($operation->status !== DataCleansingOperation::STATUS_FAILED) {
                throw ValidationException::withMessages([
                    'operation' => ['لا يمكن استئناف عملية ليست في حالة فشل.'],
                ]);
            }

            $operation->update([
                'status' => DataCleansingOperation::STATUS_QUEUED,
                'error_code' => null,
                'error_message' => null,
            ]);

            $operation->sheet()->update(['status' => 'cleaning']);

            return $operation->fresh();
        }, 3);

        ProcessDataCleansingBatchJob::dispatch($operation->id);

        return $this->successResponse([
            'operation' => $this->operationPayload($operation),
        ], 'تمت جدولة استئناف التنظيف من آخر دفعة مكتملة.', 202);
    }

    private function operationForUser(Request $request, int $sheetId, string $operationUuid, bool $lock = false): DataCleansingOperation
    {
        $query = DataCleansingOperation::query()
            ->where('uuid', $operationUuid)
            ->where('sheet_id', $sheetId)
            ->where('user_id', $request->user()->id);

        if ($lock) {
            $query->lockForUpdate();
        }

        return $query->firstOrFail();
    }

    private function operationPayload(DataCleansingOperation $operation): array
    {
        return [
            'id' => $operation->uuid,
            'status' => $operation->status,
            'action' => $operation->action,
            'column' => $operation->column,
            'total_rows' => $operation->total_rows,
            'processed_rows' => $operation->processed_rows,
            'affected_rows' => $operation->affected_rows,
            'snapshot_processed_rows' => $operation->snapshot_processed_rows,
            'progress_percent' => $operation->progressPercent(),
            'started_at' => $operation->started_at?->toISOString(),
            'completed_at' => $operation->completed_at?->toISOString(),
            'error_code' => $operation->error_code,
            'error_message' => $operation->error_message,
        ];
    }
}
