<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\DocumentSheet;
use App\Engines\QueryEngine;
use App\Traits\ApiResponse;
use Illuminate\Http\Request;

class SheetQueryController extends Controller
{
    use ApiResponse;
    public function __construct(private QueryEngine $queryEngine)
    {
    }

    public function queryData(Request $request, $sheetId)
    {
        $request->validate([
            'filters' => 'nullable|array',
            'filters.*.field' => 'required_with:filters|string',
            'filters.*.operator' => 'required_with:filters|string',
            'filters.*.value' => 'nullable',
            'search' => 'nullable|string|max:100',
            'sort' => 'nullable|array',
            'sort.field' => 'required_with:sort|string',
            'sort.dir' => 'nullable|in:asc,desc,ASC,DESC',
            'per_page' => 'nullable|integer|min:5|max:500'
        ]);

        $sheet = DocumentSheet::whereHas('document', function ($query) use ($request) {
            $query->where('user_id', $request->user()->id);
        })->findOrFail($sheetId);

        $query = $this->queryEngine->build($sheet->id, $request->all());
        $perPage = $request->input('per_page', 50);
        $data = $query->paginate($perPage);

        return $this->successResponse($data, 'تم جلب البيانات بنجاح.');
    }
}
