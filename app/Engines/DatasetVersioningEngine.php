<?php

namespace App\Engines;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class DatasetVersioningEngine
{
  
    public function createSnapshot(int $sheetId, string $actionName): void
    {
        $snapshotName = 'before_' . $actionName . '_' . time();

        Log::info("جاري أخذ لقطة احتياطية للبيانات...", ['sheet_id' => $sheetId, 'snapshot' => $snapshotName]);


        $sql = "
            INSERT INTO sheet_data_snapshots (sheet_id, snapshot_name, row_index, data, created_at, updated_at)
            SELECT sheet_id, ?, row_index, data, NOW(), NOW()
            FROM sheet_data
            WHERE sheet_id = ?
        ";

        try {
            DB::statement($sql, [$snapshotName, $sheetId]);
        } catch (\Exception $e) {

            Log::warning("لم يتم حفظ Snapshot لعدم توفر جدول sheet_data_snapshots بعد. سيتم تجاوز هذه الخطوة مؤقتاً.");
        }
    }


    public function logTransformation(int $sheetId, string $action, string $column, int $affectedRows): void
    {

        Log::info("Transformation Applied", [
            'sheet_id' => $sheetId,
            'action' => $action,
            'column' => $column,
            'affected_rows' => $affectedRows
        ]);
    }
}
