<?php

namespace App\Services;

use App\Models\DocumentSheet;
use Illuminate\Support\Facades\Storage;
use OpenSpout\Writer\XLSX\Writer;
use OpenSpout\Common\Entity\Row;

class ExportService
{
   
    public function exportSheet(int $sheetId): string
    {
        $sheet = DocumentSheet::findOrFail($sheetId);


        if (!Storage::disk('local')->exists('exports')) {
            Storage::disk('local')->makeDirectory('exports');
        }

        $fileName = 'exports/sheet_' . $sheet->id . '_' . time() . '.xlsx';
        $filePath = Storage::disk('local')->path($fileName);


        $writer = new Writer();
        $writer->openToFile($filePath);


        $firstRow = $sheet->dataRows()->orderBy('row_index', 'asc')->first();
        if (!$firstRow) {
            throw new \Exception("لا توجد بيانات لتصديرها.");
        }

        $dataArray = is_string($firstRow->data) ? json_decode($firstRow->data, true) : $firstRow->data;
        $headers = array_keys($dataArray);


        $writer->addRow(Row::fromValues($headers));


        $sheet->dataRows()->orderBy('row_index', 'asc')->chunkById(1000, function ($rows) use ($writer, $headers) {
            foreach ($rows as $dbRow) {
                $rowData = is_string($dbRow->data) ? json_decode($dbRow->data, true) : $dbRow->data;

                $rowValues = [];
                foreach ($headers as $header) {
                    $rowValues[] = $rowData[$header] ?? '';
                }

                $writer->addRow(Row::fromValues($rowValues));
            }
        });

        $writer->close();

        return $fileName;
    }
}
