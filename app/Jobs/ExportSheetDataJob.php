<?php

namespace App\Jobs;

use App\Events\ExportCompleted;
use App\Models\DocumentSheet;
use App\Services\ExportService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

class ExportSheetDataJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public $timeout = 600;

    public function __construct(
        private int $userId,
        private int $sheetId
    ) {}

    public function handle(ExportService $exportService): void
    {
        try {
            $sheet = DocumentSheet::findOrFail($this->sheetId);
            $sheet->update(['status' => 'exporting']);


            $savedFilePath = $exportService->exportSheet($this->sheetId);

            $sheet->update(['status' => 'ready']);


            $downloadUrl = url("/api/documents/exports/download?file=" . urlencode($savedFilePath));


            broadcast(new ExportCompleted($this->userId, $this->sheetId, $downloadUrl));

            Log::info("Export job completed successfully for sheet ID: " . $this->sheetId);

        } catch (\Exception $e) {
            Log::error("فشل تصدير الملف في الخلفية: " . $e->getMessage(), ['sheet_id' => $this->sheetId]);
            DocumentSheet::where('id', $this->sheetId)->update(['status' => 'failed']);
        }
    }
}
