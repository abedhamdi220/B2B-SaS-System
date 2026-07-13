<?php

namespace App\Services;

use App\Models\Document;
use App\Models\Report;
use Exception;
use Illuminate\Support\Facades\DB;

class AnalysisService
{
 
    public function generateReport(Document $document, string $title, array $config = []): Report
    {

        $firstRowData = $this->getFirstValidRowData($document);

        if (empty($firstRowData)) {
            throw new Exception("لا توجد بيانات كافية لتحليلها في هذا الملف.");
        }

        $columns = array_keys($firstRowData);
        $numericColumns = [];
        $categoricalColumns = [];


        foreach ($columns as $column) {
            $value = $firstRowData[$column] ?? null;
            if ($this->isLikelyNumeric($value)) {
                $numericColumns[] = $column;
            } else {
                $categoricalColumns[] = $column;
            }
        }


        $totalRows = 0;
        $aggregations = array_fill_keys($numericColumns, [
            'sum' => 0, 'count' => 0, 'min' => PHP_FLOAT_MAX, 'max' => PHP_FLOAT_MIN
        ]);

        $groupByColumn = $config['group_by'] ?? null;
        $targetCol = $config['target_column'] ?? null;
        $groupAnalysis = [];
        $maxGroupsLimit = 500;

        foreach ($document->sheets as $sheet) {

            $cursor = DB::table('sheet_data')->where('sheet_id', $sheet->id)->cursor();

            foreach ($cursor as $rawRow) {
                $totalRows++;


                $rowData = is_string($rawRow->data) ? json_decode($rawRow->data, true) : $rawRow->data;

                if (!is_array($rowData)) continue;


                foreach ($numericColumns as $numCol) {
                    $rawVal = $rowData[$numCol] ?? null;
                    if ($this->isLikelyNumeric($rawVal)) {
                        $val = $this->cleanNumeric($rawVal);
                        $aggregations[$numCol]['sum'] += $val;
                        $aggregations[$numCol]['count']++;
                        $aggregations[$numCol]['min'] = min($aggregations[$numCol]['min'], $val);
                        $aggregations[$numCol]['max'] = max($aggregations[$numCol]['max'], $val);
                    }
                }


                if ($groupByColumn && in_array($groupByColumn, $categoricalColumns)) {
                    $groupKey = (string) ($rowData[$groupByColumn] ?? 'غير مصنف');
                    $groupKey = trim($groupKey) === '' ? 'فارغ' : $groupKey;


                    if (!isset($groupAnalysis[$groupKey]) && count($groupAnalysis) >= $maxGroupsLimit) {
                        $groupKey = 'أخرى (متعدد)';
                    }

                    if (!isset($groupAnalysis[$groupKey])) {
                        $groupAnalysis[$groupKey] = ['count' => 0, 'sum_target' => 0];
                    }

                    $groupAnalysis[$groupKey]['count']++;

                    if ($targetCol && $this->isLikelyNumeric($rowData[$targetCol] ?? null)) {
                        $groupAnalysis[$groupKey]['sum_target'] += $this->cleanNumeric($rowData[$targetCol]);
                    }
                }
            }
        }


        $finalAggregations = [];
        foreach ($aggregations as $col => $agg) {
            if ($agg['count'] > 0) {
                $finalAggregations[$col] = [
                    'sum' => round($agg['sum'], 2),
                    'average' => round($agg['sum'] / $agg['count'], 2),
                    'min' => round($agg['min'], 2),
                    'max' => round($agg['max'], 2),
                ];
            }
        }

        $finalGroupAnalysis = [];
        if (!empty($groupAnalysis)) {

            uasort($groupAnalysis, fn($a, $b) => $b['count'] <=> $a['count']);
            $finalGroupAnalysis = [
                'grouped_by' => $groupByColumn,
                'data' => array_slice($groupAnalysis, 0, 10, true)
            ];
        }

        $summaryData = [
            'meta' => [
                'total_rows' => $totalRows,
                'columns' => $columns,
                'numeric_columns' => $numericColumns,
                'categorical_columns' => $categoricalColumns,
            ],
            'aggregations' => $finalAggregations,
            'group_analysis' => $finalGroupAnalysis,
        ];


        return Report::create([
            'user_id' => $document->user_id,
            'document_id' => $document->id,
            'title' => $title,
            'summary_data' => $summaryData,
        ]);
    }


    public function getUserReportsSummary(int $userId): array
    {
        $totalReports = Report::where('user_id', $userId)->count();

        $recentReports = Report::where('user_id', $userId)
                               ->latest()
                               ->take(5)
                               ->get(['id', 'title', 'created_at']);

        return [
            'total_reports' => $totalReports,
            'recent_reports' => $recentReports
        ];
    }


    private function cleanNumeric($value): float
    {
        return (float) str_replace([',', ' '], '', (string) $value);
    }

    private function isLikelyNumeric($value): bool
    {
        if ($value === null || $value === '') return false;
        return is_numeric(str_replace([',', ' '], '', (string) $value));
    }

    private function getFirstValidRowData(Document $document): ?array
    {
        foreach ($document->sheets as $sheet) {
            $firstRow = $sheet->dataRows()->first();
            if ($firstRow && !empty($firstRow->data)) {
                return is_string($firstRow->data) ? json_decode($firstRow->data, true) : $firstRow->data;
            }
        }
        return null;
    }
}
