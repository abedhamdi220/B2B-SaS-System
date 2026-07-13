<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\ExportSheetDataJob;
use App\Models\DocumentSheet;
use App\Traits\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class ExportController extends Controller
{
    use ApiResponse;

  
    public function requestExport(Request $request, $sheetId)
    {
        $sheet = DocumentSheet::whereHas('document', function ($query) use ($request) {
            $query->where('user_id', $request->user()->id);
        })->findOrFail($sheetId);

        ExportSheetDataJob::dispatch($request->user()->id, $sheet->id);

        return $this->successResponse(
            null,
            'جاري تجهيز وبناء ملف الإكسل. سيصلك إشعار يحتوي على رابط التحميل فور جهوزيته.',
            202
        );
    }
    public function download(Request $request)
    {
        $request->validate([
            'file' => 'required|string'
        ]);

        $filePath = urldecode($request->file);

        if (!Storage::disk('local')->exists($filePath)) {
            return $this->errorResponse('الملف غير موجود أو انتهت صلاحيته.', 404);
        }
        return Storage::disk('local')->download($filePath);
    }
}
