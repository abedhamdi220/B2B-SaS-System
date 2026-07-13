<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\CleanseSheetDataJob;
use App\Models\DocumentSheet;
use App\Traits\ApiResponse;
use Illuminate\Http\Request;

class DataCleansingController extends Controller
{
    use ApiResponse;


    public function cleanse(Request $request, $sheetId)
    {

        $request->validate([
            'action' => 'required|string|in:trim_spaces,fill_nulls,remove_duplicates',
            'column' => 'required|string',
            'default_value' => 'required_if:action,fill_nulls'
        ]);


      $sheet = DocumentSheet::whereHas('document', function ($query) use ($request) {
            $query->where('user_id', $request->user()->id);
        })->findOrFail($sheetId);


        CleanseSheetDataJob::dispatch(
            $sheet->id,
            $request->action,
            $request->column,
            $request->default_value ?? null
        );


        return $this->successResponse(
            null,
            'تم استلام أمر التنظيف وجاري معالجة البيانات في الخلفية. سيتم تحديث الجدول فور الانتهاء.',
            202
        );
    }
}
