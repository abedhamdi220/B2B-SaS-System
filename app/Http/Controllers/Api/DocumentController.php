<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Document\UploadRequest;
use App\Models\Document;
use App\Services\DocumentService;
use App\Traits\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class DocumentController extends Controller
{
    use ApiResponse;

    public function __construct(private DocumentService $documentService)
    {
    }

    public function index(Request $request)
    {

        $documents = Document::where('user_id', $request->user()->id)
            ->orderBy('created_at', 'desc')
            ->get();

        return $this->successResponse($documents, 'تم جلب الملفات بنجاح.');
    }

    public function store(UploadRequest $request)
    {
        $document = $this->documentService->uploadAndProcess(
            $request->file('file'),
            $request->user()->id
        );

        return $this->successResponse(
            $document,
            'تم استلام الملف وجاري معالجته في الخلفية.',
            202
        );
    }

    public function show(Request $request, $id)
    {
        $document = Document::where('user_id', $request->user()->id)
            ->with(['sheets' => function($query) {
                $query->with(['dataRows' => function($q) {
                    $q->orderBy('row_index')->limit(10);
                }]);
            }])
            ->findOrFail($id);

        return $this->successResponse($document);
    }
     public function upload(Request $request)
    {
        $request->validate([
            'file' => 'required|file|mimes:xlsx,xls,csv|max:20480',
        ], [
            'file.required' => 'يرجى اختيار ملف للرفع.',
            'file.mimes' => 'صيغة الملف غير مدعومة. يرجى رفع ملفات Excel أو CSV فقط.',
            'file.max' => 'حجم الملف يتجاوز الحد المسموح به (20 ميجابايت).'
        ]);

        try {

            $document = $this->documentService->uploadAndProcess(
                $request->file('file'),
                $request->user()->id
            );
            return $this->successResponse(
                ['document_id' => $document->id],
                'تم استلام الملف بنجاح وجاري تحليله واستخراج الرؤى منه في الخلفية.',
                202
            );

        } catch (\Exception $e) {
            Log::error('Document Upload Failed: ' . $e->getMessage(), ['user_id' => $request->user()->id]);
            return $this->errorResponse('حدث خطأ غير متوقع أثناء استلام الملف. فريقنا يعمل على إصلاحه.', 500);
        }
    }
}
