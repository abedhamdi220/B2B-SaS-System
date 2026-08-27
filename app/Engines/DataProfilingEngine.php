<?php

namespace App\Engines;

use App\Models\SheetData;

class DataProfilingEngine
{
    public function profile(int $sheetId, array $schema): array
    {
        $numericColumns = array_keys(array_filter(
            $schema,
            fn (string $type): bool => in_array($type, ['numeric', 'integer', 'float', 'double'], true)
        ));
        $categoricalColumns = array_keys(array_filter(
            $schema,
            fn (string $type): bool => in_array($type, ['categorical', 'mixed', 'boolean'], true)
        ));
        $numericStats = $this->initializeNumericStats($numericColumns);
        $categoryCounts = array_fill_keys($categoricalColumns, []);
        $crossAggregations = array_fill_keys($categoricalColumns, []);
        $totalRows = 0;

        foreach (SheetData::query()->where('sheet_id', $sheetId)->orderBy('id')->cursor() as $row) {
            $totalRows++;
            $data = $row->data;

            foreach ($numericColumns as $column) {
                $value = $this->numericValue($data[$column] ?? null);

                if ($value === null) {
                    continue;
                }

                $numericStats[$column]['count']++;
                $numericStats[$column]['sum'] += $value;
                $numericStats[$column]['min'] = $numericStats[$column]['min'] === null
                    ? $value
                    : min($numericStats[$column]['min'], $value);
                $numericStats[$column]['max'] = $numericStats[$column]['max'] === null
                    ? $value
                    : max($numericStats[$column]['max'], $value);
            }

            foreach ($categoricalColumns as $categoryColumn) {
                $category = $this->categoryValue($data[$categoryColumn] ?? null);

                if ($category === null) {
                    continue;
                }

                $categoryCounts[$categoryColumn][$category] = ($categoryCounts[$categoryColumn][$category] ?? 0) + 1;

                foreach ($numericColumns as $numericColumn) {
                    $value = $this->numericValue($data[$numericColumn] ?? null);

                    if ($value === null) {
                        continue;
                    }

                    $crossAggregations[$categoryColumn][$numericColumn][$category] =
                        ($crossAggregations[$categoryColumn][$numericColumn][$category] ?? 0) + $value;
                }
            }
        }

        foreach ($numericStats as $column => $stats) {
            $numericStats[$column]['average'] = $stats['count'] > 0 ? $stats['sum'] / $stats['count'] : null;
        }

        $profile = [
            'numeric_stats' => $numericStats,
            'categorical_stats' => [],
            'cross_aggregations' => [],
            'meta' => [
                'total_rows' => $totalRows,
                'columns_schema' => $schema,
            ],
        ];

        foreach ($categoricalColumns as $column) {
            $counts = $categoryCounts[$column];
            arsort($counts);
            $topCategories = array_slice($counts, 0, 10, true);

            $profile['categorical_stats'][$column] = [
                'distinct_count' => count($counts),
                'top_values' => array_map(
                    fn (string $category, int $frequency): array => [
                        'category' => $category,
                        'frequency' => $frequency,
                    ],
                    array_keys($topCategories),
                    array_values($topCategories)
                ),
            ];

            foreach ($numericColumns as $numericColumn) {
                $sums = $crossAggregations[$column][$numericColumn] ?? [];
                $topSums = array_intersect_key($sums, $topCategories);

                if ($topSums !== []) {
                    $profile['cross_aggregations'][$column][$numericColumn] = $topSums;
                }
            }
        }

        return $profile;
    }

    private function initializeNumericStats(array $columns): array
    {
        $stats = [];

        foreach ($columns as $column) {
            $stats[$column] = [
                'count' => 0,
                'sum' => 0.0,
                'average' => null,
                'min' => null,
                'max' => null,
            ];
        }

        return $stats;
    }

    private function numericValue(mixed $value): ?float
    {
        if (is_int($value) || is_float($value)) {
            return (float) $value;
        }

        if (! is_string($value)) {
            return null;
        }

        $normalized = str_replace(',', '', trim($value));

        return is_numeric($normalized) ? (float) $normalized : null;
    }

    private function categoryValue(mixed $value): ?string
    {
        if ($value === null || is_array($value) || is_object($value)) {
            return null;
        }

        $normalized = trim((string) $value);

        return $normalized === '' ? null : $normalized;
    }
}
