<?php

namespace App\Jobs;

use App\Models\Document;
use App\Models\DocumentSheet;
use App\Models\SheetData;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Cache; 
use App\Services\AnalysisService;
use OpenSpout\Reader\CSV\Reader as CSVReader;
use OpenSpout\Reader\XLSX\Reader as XLSXReader;
use Exception;

class ProcessExcelFileJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public $timeout = 600;

    public function __construct(public Document $document)
    {
    }

    public function handle(): void
    {
        try {

            $this->document->update(['status' => 'processing']);

            $filePath = Storage::disk('local')->path($this->document->file_path);
            $extension = pathinfo($filePath, PATHINFO_EXTENSION);


            if (strtolower($extension) === 'csv') {
                $reader = new CSVReader();
            } elseif (in_array(strtolower($extension), ['xlsx', 'xls'])) {
                $reader = new XLSXReader();
            } else {
                throw new Exception("صيغة الملف غير مدعومة للقراءة: " . $extension);
            }

            $reader->open($filePath);

            $totalRowCount = 0;

            foreach ($reader->getSheetIterator() as $sheet) {

                $dbSheet = DocumentSheet::create([
                    'document_id' => $this->document->id,
                    'sheet_name' => $sheet->getName(),
                ]);

                $headers = [];
                $batchData = [];
                $rowIndex = 1;

                foreach ($sheet->getRowIterator() as $row) {
                    $cells = $row->toArray();


                    if ($rowIndex === 1) {
                        $headers = $this->sanitizeHeaders($cells);
                        $rowIndex++;
                        continue;
                    }


                    if (empty(array_filter($cells))) {
                        $rowIndex++;
                        continue;
                    }


                    $rowData = [];
                    foreach ($headers as $index => $header) {

                        $rowData[$header] = $cells[$index] ?? null;
                    }

                    $batchData[] = [
                        'sheet_id' => $dbSheet->id,
                        'row_index' => $rowIndex,
                        'data' => json_encode($rowData, JSON_UNESCAPED_UNICODE),
                        'created_at' => now(),
                        'updated_at' => now(),
                    ];

                    $totalRowCount++;


                    if (count($batchData) >= 500) {
                        SheetData::insert($batchData);
                        $batchData = [];
                    }

                    $rowIndex++;
                }


                if (!empty($batchData)) {
                    SheetData::insert($batchData);
                }
            }

            $reader->close();


            $this->document->update([
                'status' => 'completed',
                'row_count' => $totalRowCount,
            ]);


            try {

                $analysisService = app(AnalysisService::class);


                $analysisService->generateReport(
                    $this->document,
                    'التحليل التلقائي: ' . pathinfo($this->document->file_name, PATHINFO_FILENAME),
                    []
                );


                Cache::forget('user_reports_summary_' . $this->document->user_id);

            } catch (\Throwable $reportError) {
                Log::error('فشل التوليد التلقائي للتقرير للملف ID ' . $this->document->id . ': ' . $reportError->getMessage());
            }

        } catch (\Throwable $e) {
            Log::error('Error processing document ID ' . $this->document->id . ': ' . $e->getMessage());

            $this->document->update([
                'status' => 'failed',
                'error_message' => 'حدث خطأ أثناء معالجة الملف: ' . $e->getMessage(),
            ]);
        }
    }


    private function sanitizeHeaders(array $cells): array
    {
        $headers = [];
        foreach ($cells as $index => $cell) {
            $cleanHeader = trim((string)$cell);
            if (empty($cleanHeader)) {
                $cleanHeader = 'column_' . ($index + 1);
            }

            $originalHeader = $cleanHeader;
            $counter = 1;
            while (in_array($cleanHeader, $headers)) {
                $cleanHeader = $originalHeader . '_' . $counter;
                $counter++;
            }
            $headers[] = $cleanHeader;
        }
        return $headers;
    }
}
