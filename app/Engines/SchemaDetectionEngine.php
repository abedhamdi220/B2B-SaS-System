<?php

namespace App\Engines;

use Illuminate\Support\Facades\DB;

class SchemaDetectionEngine
{
   
    public function detect(int $sheetId, array $columns): array
    {
        $schema = [];


        $sampleData = DB::table('sheet_data')
            ->where('sheet_id', $sheetId)
            ->inRandomOrder()
            ->limit(1000)
            ->pluck('data')
            ->map(fn($row) => is_string($row) ? json_decode($row, true) : $row);

        if ($sampleData->isEmpty()) {
            return array_fill_keys($columns, 'Unknown');
        }

        foreach ($columns as $column) {
            $schema[$column] = $this->inferColumnType($sampleData, $column);
        }

        return $schema;
    }


    private function inferColumnType($sampleData, string $column): string
    {
        $types = ['numeric' => 0, 'date' => 0, 'boolean' => 0, 'email' => 0, 'categorical' => 0];
        $total = 0;

        foreach ($sampleData as $row) {
            $value = $row[$column] ?? null;


            if ($value === null || trim((string) $value) === '') continue;

            $total++;
            $value = trim((string) $value);

            if ($this->isNumeric($value)) {
                $types['numeric']++;
            } elseif (strtotime($value) !== false) {
                $types['date']++;
            } elseif (in_array(strtolower($value), ['true', 'false', '1', '0', 'yes', 'no', 'نعم', 'لا'], true)) {
                $types['boolean']++;
            } elseif (filter_var($value, FILTER_VALIDATE_EMAIL)) {
                $types['email']++;
            } else {
                $types['categorical']++;
            }
        }

        if ($total === 0) return 'Empty';


        foreach ($types as $type => $count) {
            if (($count / $total) >= 0.90) {
                return $type;
            }
        }


        return 'mixed';
    }

    private function isNumeric($value): bool
    {
        return is_numeric(str_replace([',', ' '], '', $value));
    }
}
