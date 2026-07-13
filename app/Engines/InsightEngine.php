<?php

namespace App\Engines;

class InsightEngine
{
  
    public function generateInsights(array $profileData): array
    {
        $insights = [];
        $totalRows = $profileData['meta']['total_rows'] ?? 0;

        if ($totalRows === 0) {
            return $insights;
        }


        foreach ($profileData['numeric_stats'] ?? [] as $column => $stats) {
            $avg = (float) $stats['average'];
            $max = (float) $stats['max'];
            $min = (float) $stats['min'];


            if ($min === $max) {
                $insights[] = $this->createInsight('Data Warning', 'Zero Variance', $column, "جميع القيم في هذا العمود متطابقة وتساوي ({$avg}). قد يكون هذا العمود غير مفيد للتحليل التنبؤي.");
                continue;
            }


            if ($avg > 0 && $max > ($avg * 5)) {
                $insights[] = $this->createInsight('Anomaly Detected', 'High Skewness', $column, "الحد الأقصى ({$max}) أعلى بكثير من المتوسط ({$avg}). هذا يشير إلى وجود قيم شاذة (Outliers) تسحب المتوسط للأعلى بقوة.");
            }
        }


        foreach ($profileData['categorical_stats'] ?? [] as $column => $stats) {
            $distinctCount = (int) $stats['distinct_count'];
            $topValues = $stats['top_values'] ?? [];


            if ($distinctCount === $totalRows) {
                $insights[] = $this->createInsight('Schema Insight', 'Unique Identifier', $column, "هذا العمود يحتوي على قيم فريدة تماماً بنسبة 100% (مثل أرقام الهوية أو الـ IDs).");
                continue;
            }


            if (!empty($topValues)) {
                $topValue = (array) $topValues[0];
                $frequency = (int) $topValue['frequency'];
                $percentage = ($frequency / $totalRows) * 100;

                if ($percentage >= 80) {
                    $insights[] = $this->createInsight('Data Pattern', 'Categorical Dominance', $column, "القيمة '{$topValue['category']}' تهيمن على " . round($percentage, 2) . "% من إجمالي البيانات.");
                }
            }
        }

        return $insights;
    }

    private function createInsight(string $type, string $metric, string $column, string $description): array
    {
        return [
            'type' => $type,
            'metric' => $metric,
            'column' => $column,
            'description' => $description,
        ];
    }
}
