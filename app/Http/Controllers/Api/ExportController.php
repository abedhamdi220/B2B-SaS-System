<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\ProcessSheetExportJob;
use App\Models\SheetExport;
use App\Services\SheetExportService;
use App\Traits\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ExportController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly SheetExportService $sheetExportService)
    {
    }

    public function requestExport(Request $request, int $sheetId)
    {
        $export = $this->sheetExportService->start($request->user()->id, $sheetId);
        ProcessSheetExportJob::dispatch($export->id);

        return $this->successResponse([
            'export' => $this->exportPayload($export),
        ], 'تم بدء تجهيز ملف التصدير. ستظهر حالة الملف ورابط تنزيله فور جاهزيته.', 202);
    }

    public function latestExport(Request $request, int $sheetId)
    {
        $export = SheetExport::query()
            ->where('user_id', $request->user()->id)
            ->where('sheet_id', $sheetId)
            ->latest('id')
            ->first();

        return $this->successResponse([
            'export' => $export ? $this->exportPayload($export) : null,
        ]);
    }

    public function showExport(Request $request, int $sheetId, string $exportUuid)
    {
        $export = $this->exportForUser($request, $sheetId, $exportUuid);

        return $this->successResponse([
            'export' => $this->exportPayload($export),
        ]);
    }

    public function download(Request $request, int $sheetId, string $exportUuid): StreamedResponse
    {
        $export = $this->exportForUser($request, $sheetId, $exportUuid);

        abort_unless($export->status === SheetExport::STATUS_COMPLETED, 409, 'ملف التصدير لم يكتمل بعد.');
        abort_if($export->expires_at?->isPast(), 410, 'انتهت صلاحية ملف التصدير. أعد إنشاء ملف جديد.');
        abort_unless($export->file_path && Storage::disk('local')->exists($export->file_path), 404, 'ملف التصدير غير موجود.');

        return Storage::disk('local')->download($export->file_path, $export->file_name ?: 'export.xlsx');
    }

    private function exportForUser(Request $request, int $sheetId, string $exportUuid): SheetExport
    {
        return SheetExport::query()
            ->where('uuid', $exportUuid)
            ->where('sheet_id', $sheetId)
            ->where('user_id', $request->user()->id)
            ->firstOrFail();
    }

    private function exportPayload(SheetExport $export): array
    {
        return [
            'id' => $export->uuid,
            'status' => $export->status,
            'file_name' => $export->file_name,
            'completed_at' => $export->completed_at?->toISOString(),
            'expires_at' => $export->expires_at?->toISOString(),
            'error_code' => $export->error_code,
            'error_message' => $export->error_message,
        ];
    }
}
