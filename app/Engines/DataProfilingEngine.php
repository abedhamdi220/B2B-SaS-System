<?php

namespace App\Engines;

use Illuminate\Support\Facades\DB;

class DataProfilingEngine
{

    public function profile(int $sheetId, array $schema): array
    {
        $profile = [
            'numeric_stats' => [],
            'categorical_stats' => [],
            'cross_aggregations' => [],
            'meta' => [
                'total_rows' => DB::table('sheet_data')->where('sheet_id', $sheetId)->count(),
                'columns_schema' => $schema
            ]
        ];


        $numericColumns = array_keys(array_filter($schema, fn($type) => in_array($type, ['numeric', 'integer', 'float', 'double'])));

        foreach ($numericColumns as $col) {

            $stats = DB::table('sheet_data')
                ->where('sheet_id', $sheetId)
                ->selectRaw("
                    COUNT(id) as count,
                    SUM(CAST(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(data, '$.\"$col\"')), ',', '') AS DECIMAL(15,4))) as sum,
                    AVG(CAST(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(data, '$.\"$col\"')), ',', '') AS DECIMAL(15,4))) as average,
                    MIN(CAST(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(data, '$.\"$col\"')), ',', '') AS DECIMAL(15,4))) as min,
                    MAX(CAST(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(data, '$.\"$col\"')), ',', '') AS DECIMAL(15,4))) as max
                ")->first();

            $profile['numeric_stats'][$col] = (array) $stats;
        }


        $categoricalColumns = array_keys(array_filter($schema, fn($type) => in_array($type, ['categorical', 'mixed', 'boolean'])));

        foreach ($categoricalColumns as $col) {


            $distribution = DB::table('sheet_data')
                ->where('sheet_id', $sheetId)
                ->selectRaw("JSON_UNQUOTE(JSON_EXTRACT(data, '$.\"$col\"')) as category, COUNT(id) as frequency")
                ->whereRaw("JSON_UNQUOTE(JSON_EXTRACT(data, '$.\"$col\"')) IS NOT NULL")
                ->whereRaw("JSON_UNQUOTE(JSON_EXTRACT(data, '$.\"$col\"')) != ''")
                ->groupBy('category')
                ->orderByDesc('frequency')
                ->limit(10)
                ->get()
                ->toArray();

            $distinctCount = DB::table('sheet_data')
                ->where('sheet_id', $sheetId)
                ->selectRaw("COUNT(DISTINCT JSON_UNQUOTE(JSON_EXTRACT(data, '$.\"$col\"'))) as distinct_count")
                ->first()->distinct_count ?? 0;

            $profile['categorical_stats'][$col] = [
                'distinct_count' => $distinctCount,
                'top_values' => json_decode(json_encode($distribution), true)
            ];


            if (!empty($numericColumns)) {

                $selects = [
                    "JSON_UNQUOTE(JSON_EXTRACT(data, '$.\"$col\"')) as category"
                ];

                foreach ($numericColumns as $numCol) {
                    $selects[] = "SUM(CAST(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(data, '$.\"$numCol\"')), ',', '') AS DECIMAL(15,4))) as `sum_$numCol`";
                }

                $crossStats = DB::table('sheet_data')
                    ->where('sheet_id', $sheetId)
                    ->selectRaw(implode(', ', $selects))
                    ->whereRaw("JSON_UNQUOTE(JSON_EXTRACT(data, '$.\"$col\"')) IS NOT NULL")
                    ->whereRaw("JSON_UNQUOTE(JSON_EXTRACT(data, '$.\"$col\"')) != ''")
                    ->groupBy('category')

                    ->orderByDesc(DB::raw("`sum_{$numericColumns[0]}`"))
                    ->limit(10)
                    ->get();


                foreach ($crossStats as $row) {
                    $catName = (string) $row->category;
                    foreach ($numericColumns as $numCol) {
                        $prop = "sum_$numCol";
                        $profile['cross_aggregations'][$col][$numCol][$catName] = (float) $row->$prop;
                    }
                }
            }
        }

        return $profile;
    }
}
