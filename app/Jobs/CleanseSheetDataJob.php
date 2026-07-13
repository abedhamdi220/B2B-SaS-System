<?php

namespace App\Jobs;

use App\Models\DocumentSheet;
use App\Engines\DataCleansingEngine;
use App\Engines\DatasetVersioningEngine;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

class CleanseSheetDataJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public $timeout = 600; 

    public function __construct(
        private int $sheetId,
        private string $action,
        private string $column,
        private mixed $additionalParam = null
    ) {}

    public function handle(
        DataCleansingEngine $cleansingEngine,
        DatasetVersioningEngine $versioningEngine
    ): void {
        try {
            $sheet = DocumentSheet::findOrFail($this->sheetId);


            $sheet->update(['status' => 'cleaning']);


            $versioningEngine->createSnapshot($this->sheetId, $this->action);

            $affectedRows = 0;


            match ($this->action) {
                'trim_spaces' => $affectedRows = $cleansingEngine->trimSpaces($this->sheetId, $this->column),
                'fill_nulls' => $affectedRows = $cleansingEngine->fillNulls($this->sheetId, $this->column, (string) $this->additionalParam),
                'remove_duplicates' => $affectedRows = $cleansingEngine->removeDuplicates($this->sheetId, $this->column),
                default => throw new \Exception("إجراء التنظيف غير مدعوم: {$this->action}")
            };


            $versioningEngine->logTransformation($this->sheetId, $this->action, $this->column, $affectedRows);


            $sheet->update(['status' => 'ready']);

            Log::info("Data cleansing completed via Engine.", [
                'sheet_id' => $this->sheetId,
                'affected_rows' => $affectedRows
            ]);

        } catch (\Exception $e) {
            Log::error("Data cleansing Engine failed: " . $e->getMessage());
            DocumentSheet::where('id', $this->sheetId)->update(['status' => 'failed']);
        }
    }
}
