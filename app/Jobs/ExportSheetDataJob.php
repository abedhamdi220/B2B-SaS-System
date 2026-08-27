<?php

namespace App\Jobs;

use App\Services\SheetExportService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

/**
 * Compatibility wrapper for exports queued before persisted export operations.
 */
class ExportSheetDataJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 2;
    public int $timeout = 30;
    public array $backoff = [15, 60];

    public function __construct(
        private readonly int $userId,
        private readonly int $sheetId,
    ) {
        // Uses the default MySQL queue, which is already processed by queue:work database.
    }

    public function handle(SheetExportService $sheetExportService): void
    {
        $export = $sheetExportService->start($this->userId, $this->sheetId);
        ProcessSheetExportJob::dispatch($export->id)->afterCommit();

        Log::info('Legacy export job forwarded to a persisted export operation.', [
            'sheet_id' => $this->sheetId,
            'export_id' => $export->id,
        ]);
    }
}
