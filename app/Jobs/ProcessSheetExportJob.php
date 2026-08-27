<?php

namespace App\Jobs;

use App\Models\DocumentSheet;
use App\Models\SheetExport;
use App\Services\ExportService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use Throwable;

class ProcessSheetExportJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 2;
    public int $timeout = 600;
    public array $backoff = [15, 60];

    public function __construct(private readonly int $exportId)
    {
        // Uses the default MySQL queue, which is already processed by queue:work database.
    }

    public function handle(ExportService $exportService): void
    {
        $export = SheetExport::query()->findOrFail($this->exportId);

        if (! $export->isActive()) {
            return;
        }

        $sheet = DocumentSheet::query()->findOrFail($export->sheet_id);
        $export->update([
            'status' => SheetExport::STATUS_PROCESSING,
            'started_at' => $export->started_at ?? now(),
            'error_code' => null,
            'error_message' => null,
        ]);
        $sheet->update(['status' => 'exporting']);

        $filePath = $exportService->exportSheet($export->sheet_id);
        $fileName = basename($filePath);

        $export->update([
            'status' => SheetExport::STATUS_COMPLETED,
            'file_path' => $filePath,
            'file_name' => $fileName,
            'completed_at' => now(),
            'expires_at' => now()->addHours(24),
            'error_code' => null,
            'error_message' => null,
        ]);
        $sheet->update(['status' => 'ready']);

        Log::info('Sheet export completed and persisted.', [
            'export_id' => $export->id,
            'sheet_id' => $export->sheet_id,
            'file_name' => $fileName,
        ]);
    }

    public function failed(Throwable $exception): void
    {
        $export = SheetExport::query()->find($this->exportId);

        if (! $export || ! $export->isActive()) {
            return;
        }

        $export->update([
            'status' => SheetExport::STATUS_FAILED,
            'error_code' => 'EXPORT_FAILED',
            'error_message' => 'تعذر إنشاء ملف التصدير. يمكنك المحاولة مجدداً.',
        ]);
        DocumentSheet::query()->whereKey($export->sheet_id)->update(['status' => 'ready']);

        Log::error('Sheet export permanently failed.', [
            'export_id' => $export->id,
            'sheet_id' => $export->sheet_id,
            'exception' => $exception,
        ]);
    }
}
