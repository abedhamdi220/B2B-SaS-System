<?php

namespace App\Services;

use App\Models\SheetData;
use Illuminate\Database\Eloquent\Builder;

class DynamicQueryService
{
    
    private const ALLOWED_OPERATORS = ['=', '!=', '>', '<', '>=', '<=', 'like', 'in', 'not_in'];


    public function buildQuery(int $sheetId, array $payload): Builder
    {
        $query = SheetData::where('sheet_id', $sheetId);


        if (!empty($payload['search'])) {
            $searchTerm = $payload['search'];
            $query->whereRaw('JSON_SEARCH(data, "all", ?) IS NOT NULL', ["%{$searchTerm}%"]);
        }


        if (!empty($payload['filters']) && is_array($payload['filters'])) {
            foreach ($payload['filters'] as $filter) {
                if ($this->isValidFilter($filter)) {
                    $this->applyFilter($query, $filter);
                }
            }
        }
        if (!empty($payload['sort']) && isset($payload['sort']['field'])) {
            $direction = strtolower($payload['sort']['dir'] ?? 'asc') === 'desc' ? 'desc' : 'asc';
            $field = $payload['sort']['field'];
            $query->orderBy("data->{$field}", $direction);
        } else {

            $query->orderBy('row_index', 'asc');
        }

        return $query;
    }


    private function isValidFilter(array $filter): bool
    {
        return isset($filter['field'], $filter['operator'], $filter['value'])
            && in_array(strtolower($filter['operator']), self::ALLOWED_OPERATORS);
    }


    private function applyFilter(Builder $query, array $filter): void
    {
        $field = "data->{$filter['field']}";
        $operator = strtolower($filter['operator']);
        $value = $filter['value'];

        switch ($operator) {
            case 'in':
                if (is_array($value)) {
                    $query->whereIn($field, $value);
                }
                break;
            case 'not_in':
                if (is_array($value)) {
                    $query->whereNotIn($field, $value);
                }
                break;
            case 'like':
                $query->where($field, 'LIKE', "%{$value}%");
                break;
            default:
                $query->where($field, $operator, $value);
                break;
        }
    }
}
