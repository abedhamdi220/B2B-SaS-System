<?php

namespace App\Services;

use App\Models\SheetData;
use Illuminate\Support\Facades\DB;

class DataCleansingService
{
    
    public function trimSpaces(int $sheetId, string $column): int
    {
        $updatedCount = 0;


        SheetData::where('sheet_id', $sheetId)->chunkById(500, function ($rows) use ($column, &$updatedCount) {
            foreach ($rows as $row) {
                $data = is_string($row->data) ? json_decode($row->data, true) : $row->data;

                if (isset($data[$column]) && is_string($data[$column])) {

                    $cleanedValue = trim(preg_replace('/\s+/', ' ', $data[$column]));

                    if ($data[$column] !== $cleanedValue) {
                        $data[$column] = $cleanedValue;
                        $row->data = json_encode($data, JSON_UNESCAPED_UNICODE);
                        $row->save();
                        $updatedCount++;
                    }
                }
            }
        });

        return $updatedCount;
    }


    public function fillNulls(int $sheetId, string $column, mixed $defaultValue): int
    {
        $updatedCount = 0;

        SheetData::where('sheet_id', $sheetId)->chunkById(500, function ($rows) use ($column, $defaultValue, &$updatedCount) {
            foreach ($rows as $row) {
                $data = is_string($row->data) ? json_decode($row->data, true) : $row->data;


                if (!isset($data[$column]) || is_null($data[$column]) || trim((string)$data[$column]) === '') {
                    $data[$column] = $defaultValue;
                    $row->data = json_encode($data, JSON_UNESCAPED_UNICODE);
                    $row->save();
                    $updatedCount++;
                }
            }
        });

        return $updatedCount;
    }


    public function removeDuplicates(int $sheetId, string $column): int
    {

        $deletedCount = 0;

        $duplicates = DB::table('sheet_data')
            ->selectRaw('MIN(id) as keep_id, JSON_UNQUOTE(JSON_EXTRACT(data, ?)) as col_value', ["$.{$column}"])
            ->where('sheet_id', $sheetId)
            ->groupBy('col_value')
            ->havingRaw('COUNT(id) > 1')
            ->pluck('keep_id')
            ->toArray();

        if (!empty($duplicates)) {
            $deletedCount = DB::table('sheet_data')
                ->where('sheet_id', $sheetId)
                ->whereNotIn('id', $duplicates)
                ->whereRaw('JSON_UNQUOTE(JSON_EXTRACT(data, ?)) IN (SELECT JSON_UNQUOTE(JSON_EXTRACT(data, ?)) FROM sheet_data WHERE id IN (?))', ["$.{$column}", "$.{$column}", implode(',', $duplicates)])
                ->delete();
        }

        return $deletedCount;
    }
}
