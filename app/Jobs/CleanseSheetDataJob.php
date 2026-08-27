<?php

namespace App\Jobs;

use App\Services\DataCleansingOperationService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

/**
 * Backward-compatible entry point for jobs queued before the batch-processing rollout.
 * New requests are dispatched directly to ProcessDataCleansingBatchJob through the API.
 */
class CleanseSheetDataJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;
    public int $timeout = 30;
    public array $backoff = [5, 30, 120];

    public function __construct(
        private readonly int $userId,
        private readonly int $sheetId,
        private readonly string $action,
        private readonly string $column,
        private readonly mixed $additionalParam = null,
    ) {
        $this->onConnection('cleaning')->onQueue('cleaning');
    }

    public function handle(DataCleansingOperationService $operationService): void
    {
        $operation = $operationService->start(
            userId: $this->userId,
            sheetId: $this->sheetId,
            action: $this->action,
            column: $this->column,
            defaultValue: $this->additionalParam === null ? null : (string) $this->additionalParam,
        );

        ProcessDataCleansingBatchJob::dispatch($operation->id)->afterCommit();

        Log::info('Legacy cleansing job forwarded to a batch operation.', [
            'sheet_id' => $this->sheetId,
            'operation_id' => $operation->id,
        ]);
    }
}
