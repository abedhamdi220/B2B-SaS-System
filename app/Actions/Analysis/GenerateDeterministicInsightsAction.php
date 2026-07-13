<?php

namespace App\Actions\Analysis;

use App\Models\Document;
use App\Models\Report;
use App\Engines\InsightEngine;
use Closure;
use Illuminate\Support\Facades\Log;

class GenerateDeterministicInsightsAction
{
    public function __construct(private InsightEngine $insightEngine)
    {
    }

  
    public function handle(Document $document, Closure $next)
    {
        Log::info("جاري استخراج الرؤى الحتمية رياضياً...", ['document_id' => $document->id]);

        $profileData = $document->profile_data ?? [];
        $reportId = $document->profile_report_id ?? null;

        if (!$reportId || empty($profileData)) {
            Log::warning("تم تخطي استخراج الرؤى لعدم وجود بيانات تنميط.", ['document_id' => $document->id]);
            return $next($document);
        }

        $allInsights = [];

       
        foreach ($profileData as $sheetName => $sheetProfile) {
            $allInsights[$sheetName] = $this->insightEngine->generateInsights($sheetProfile);
        }

     
        $report = Report::find($reportId);
        if ($report) {
            $summary = $report->summary_data;
            $summary['deterministic_insights'] = $allInsights; 
            $report->update(['summary_data' => $summary]);
        }

        return $next($document);
    }
}
