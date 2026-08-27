<?php

namespace App\Actions\Ingestion;

use App\Models\Document;
use App\Models\DocumentSheet;
use App\Models\SheetData;
use Closure;
use Exception;
use Illuminate\Support\Facades\Storage;
use OpenSpout\Reader\CSV\Reader as CSVReader;
use OpenSpout\Reader\XLSX\Reader as XLSXReader;

class ExtractAndChunkDataAction
{
    public function handle(Document $document, Closure $next)
    {
        $filePath = Storage::disk('local')->path($document->file_path);
        $extension = pathinfo($filePath, PATHINFO_EXTENSION);

        if (strtolower($extension) === 'csv') {
            $reader = new CSVReader;
        } elseif (in_array(strtolower($extension), ['xlsx', 'xls'])) {
            $reader = new XLSXReader;
        } else {
            throw new Exception('صيغة الملف غير مدعومة للقراءة: '.$extension);
        }

        $reader->open($filePath);
        $totalRowCount = 0;
        $sheetNumber = 0;

        foreach ($reader->getSheetIterator() as $sheet) {
            $sheetNumber++;
            $sheetName = trim((string) $sheet->getName());

            $dbSheet = DocumentSheet::create([
                'document_id' => $document->id,
                'sheet_name' => $sheetName !== '' ? $sheetName : 'Sheet '.$sheetNumber,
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

            if (! empty($batchData)) {
                SheetData::insert($batchData);
            }
        }

        $reader->close();

        $document->update(['row_count' => $totalRowCount]);

        return $next($document);
    }

    private function sanitizeHeaders(array $cells): array
    {
        $headers = [];
        foreach ($cells as $index => $cell) {
            $cleanHeader = trim((string) $cell);
            if (empty($cleanHeader)) {
                $cleanHeader = 'column_'.($index + 1);
            }

            $originalHeader = $cleanHeader;
            $counter = 1;
            while (in_array($cleanHeader, $headers)) {
                $cleanHeader = $originalHeader.'_'.$counter;
                $counter++;
            }
            $headers[] = $cleanHeader;
        }

        return $headers;
    }
}
