<?php

namespace App\Http\Controllers\Api;

use App\Engines\QueryEngine;
use App\Http\Controllers\Controller;
use App\Models\DocumentSheet;
use App\Traits\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class SheetQueryController extends Controller
{
    use ApiResponse;

    private const MAX_FILTERS = 10;

    public function __construct(private QueryEngine $queryEngine)
    {
    }

    public function queryData(Request $request, int $sheetId)
    {
        $payload = $request->validate([
            'filters' => ['nullable', 'array', 'max:'.self::MAX_FILTERS],
            'filters.*' => ['array'],
            'filters.*.field' => ['required_with:filters', 'string', 'max:128'],
            'filters.*.operator' => ['required_with:filters', 'string', Rule::in(QueryEngine::ALLOWED_OPERATORS)],
            'filters.*.value' => ['nullable'],
            'search' => ['nullable', 'string', 'max:100'],
            'sort' => ['nullable', 'array'],
            'sort.field' => ['required_with:sort', 'string', 'max:128'],
            'sort.dir' => ['nullable', 'in:asc,desc,ASC,DESC'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:5', 'max:500'],
        ]);

        $sheet = DocumentSheet::whereHas('document', function ($query) use ($request) {
            $query->where('user_id', $request->user()->id);
        })->findOrFail($sheetId);

        $this->validateRequestedFields($payload, $this->columnsForSheet($sheet));
        $this->validateFilterValues($payload['filters'] ?? []);

        $query = $this->queryEngine->build($sheet->id, $payload);
        $perPage = $payload['per_page'] ?? 50;
        $data = $query->paginate($perPage)->withQueryString();

        return $this->successResponse($data, 'تم جلب البيانات بنجاح.');
    }

    /**
     * The importer stores each spreadsheet row as a JSON object. The first data row
     * provides the canonical header set for validating client-side filter fields.
     */
    private function columnsForSheet(DocumentSheet $sheet): array
    {
        $firstRow = $sheet->dataRows()
            ->orderBy('row_index')
            ->first(['data']);

        return is_array($firstRow?->data) ? array_keys($firstRow->data) : [];
    }

    private function validateRequestedFields(array $payload, array $allowedFields): void
    {
        $requestedFields = collect($payload['filters'] ?? [])
            ->pluck('field')
            ->filter()
            ->push(data_get($payload, 'sort.field'))
            ->filter()
            ->unique()
            ->values();

        if ($requestedFields->isEmpty()) {
            return;
        }

        $unknownFields = $requestedFields->diff($allowedFields)->values();

        if ($unknownFields->isNotEmpty()) {
            throw ValidationException::withMessages([
                'filters' => ['اسم عمود غير صالح للورقة الحالية: '.$unknownFields->implode(', ')],
            ]);
        }
    }

    private function validateFilterValues(array $filters): void
    {
        foreach ($filters as $index => $filter) {
            $operator = strtolower((string) ($filter['operator'] ?? ''));
            $value = $filter['value'] ?? null;

            if (in_array($operator, ['in', 'not_in'], true)) {
                if (! is_array($value) || $value === [] || count($value) > 100) {
                    throw ValidationException::withMessages([
                        "filters.{$index}.value" => ['هذا العامل يتطلب قائمة من 1 إلى 100 قيمة.'],
                    ]);
                }

                continue;
            }

            if (in_array($operator, ['>', '<', '>=', '<='], true) && ! is_numeric($value)) {
                throw ValidationException::withMessages([
                    "filters.{$index}.value" => ['المقارنات الرقمية تتطلب قيمة رقمية.'],
                ]);
            }
        }
    }
}
