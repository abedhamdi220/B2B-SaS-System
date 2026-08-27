<?php

namespace App\Actions\Analysis;

use App\Engines\DataProfilingEngine;
use App\Models\Document;
use App\Models\Report;
use Closure;
use Illuminate\Support\Facades\Log;

class ProfileDatasetAction
{
    public function __construct(private DataProfilingEngine $profilingEngine) {}

    /**
     * استلام الهيكل من المرحلة السابقة، إجراء التنميط الرياضي، وتوليد التقرير الأولي
     */
    public function handle(Document $document, Closure $next)
    {
        Log::info('جاري إجراء التنميط الرياضي (Data Profiling)...', ['document_id' => $document->id]);

        $schemas = $document->detected_schemas ?? [];
        $reportsData = [];

        foreach ($document->sheets as $sheet) {
            if (! isset($schemas[$sheet->id])) {
                continue;
            }

            $profile = $this->profilingEngine->profile($sheet->id, $schemas[$sheet->id]);
            $profile['meta']['sheet_id'] = $sheet->id;
            $profile['meta']['sheet_name'] = $sheet->sheet_name;
            $reportsData[$sheet->sheet_name] = $profile;
        }

        $report = Report::create([
            'user_id' => $document->user_id,
            'document_id' => $document->id,
            'title' => 'التحليل الإحصائي التلقائي',
            'summary_data' => $reportsData,
        ]);

        $document->forceFill([
            'profile_report_id' => $report->id,
            'profile_data' => $reportsData,
        ])->save();

        return $next($document);
    }
}
