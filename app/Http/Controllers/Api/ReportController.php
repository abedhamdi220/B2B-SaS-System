<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Document;
use App\Models\Report;
use App\Models\SheetData;
use App\Services\AnalysisService;
use App\Traits\ApiResponse;
use Exception;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;

class ReportController extends Controller
{
    use ApiResponse;

    public function __construct(private AnalysisService $analysisService) {}

    public function index(Request $request)
    {

        $reports = Report::where('user_id', $request->user()->id)
            ->select('id', 'title', 'created_at')
            ->latest()
            ->paginate(12);

        return $this->successResponse($reports);
    }

    public function getDocumentData(Request $request, $documentId)
    {
        $document = Document::where('user_id', $request->user()->id)->findOrFail($documentId);

        $firstSheet = $document->sheets()->first();
        if (! $firstSheet) {
            return $this->errorResponse('لا توجد شيتات في هذا الملف.', 404);
        }

        $query = SheetData::where('sheet_id', $firstSheet->id);

        if ($request->has('search')) {
            $searchTerm = $request->input('search');
            $query->whereRaw('JSON_SEARCH(data, "all", ?) IS NOT NULL', ["%{$searchTerm}%"]);
        }

        $data = $query->orderBy('row_index')->paginate(50);

        return $this->successResponse($data);
    }

    public function generate(Request $request, $documentId)
    {
        $document = Document::where('user_id', $request->user()->id)
            ->with('sheets')
            ->findOrFail($documentId);

        $request->validate([
            'title' => 'required|string|max:255',
            'config' => 'nullable|array',
            'config.group_by' => 'nullable|string',
            'config.target_column' => 'nullable|string',
        ]);

        try {
            $report = $this->analysisService->generateReport(
                $document,
                $request->title,
                $request->config ?? []
            );

            Cache::forget('user_reports_summary_'.$request->user()->id);

            return $this->successResponse($report, 'تم إنشاء التقرير بنجاح.', 201);
        } catch (Exception $e) {
            Log::error('Report Generation Failed: '.$e->getMessage(), ['document_id' => $documentId]);

            return $this->errorResponse('حدث خطأ داخلي أثناء تحليل البيانات وتوليد التقرير.', 500);
        }
    }

    public function show(Request $request, $reportId)
    {
        $report = Report::where('user_id', $request->user()->id)
            ->with('document.sheets:id,document_id,sheet_name')
            ->findOrFail($reportId);

        return $this->successResponse($report);
    }

    public function summary(Request $request)
    {
        try {
            $userId = $request->user()->id;
            $cacheKey = 'user_reports_summary_'.$userId;

            $summaryData = Cache::remember($cacheKey, now()->addMinutes(15), function () use ($userId) {
                return $this->analysisService->getUserReportsSummary($userId);
            });

            return $this->successResponse($summaryData, 'تم جلب ملخص التقارير بنجاح.');
        } catch (Exception $e) {
            Log::error('Reports Summary Fetch Failed: '.$e->getMessage(), ['user_id' => $request->user()->id]);

            return $this->errorResponse('تعذر جلب بيانات الملخص في الوقت الحالي.', 500);
        }
    }
}
