<?php

namespace App\Engines;

use Illuminate\Support\Facades\DB;

class DataCleansingEngine
{

    public function trimSpaces(int $sheetId, string $column): int
    {
       
        $sql = "
            UPDATE sheet_data
            SET data = JSON_SET(
                data,
                '$.\"$column\"',
                TRIM(REGEXP_REPLACE(JSON_UNQUOTE(JSON_EXTRACT(data, '$.\"$column\"')), '\\\\s+', ' '))
            )
            WHERE sheet_id = ?
            AND JSON_EXTRACT(data, '$.\"$column\"') IS NOT NULL
        ";

        return DB::update($sql, [$sheetId]);
    }


    public function fillNulls(int $sheetId, string $column, string $defaultValue): int
    {
        $sql = "
            UPDATE sheet_data
            SET data = JSON_SET(data, '$.\"$column\"', ?)
            WHERE sheet_id = ?
            AND (
                JSON_EXTRACT(data, '$.\"$column\"') IS NULL
                OR JSON_UNQUOTE(JSON_EXTRACT(data, '$.\"$column\"')) = ''
            )
        ";

        return DB::update($sql, [$defaultValue, $sheetId]);
    }


    public function removeDuplicates(int $sheetId, string $column): int
    {

        $sql = "
            DELETE t1 FROM sheet_data t1
            INNER JOIN sheet_data t2
            WHERE t1.sheet_id = ?
            AND t2.sheet_id = ?
            AND t1.id > t2.id
            AND JSON_UNQUOTE(JSON_EXTRACT(t1.data, '$.\"$column\"')) = JSON_UNQUOTE(JSON_EXTRACT(t2.data, '$.\"$column\"'))
        ";

        return DB::delete($sql, [$sheetId, $sheetId]);
    }
}
