<?php

namespace App\Engines;

use App\Models\SheetData;
use Illuminate\Database\Eloquent\Builder;

class QueryEngine
{
    private const ALLOWED_OPERATORS = ['=', '!=', '>', '<', '>=', '<=', 'like', 'in', 'not_in', 'is_null', 'not_null'];


    public function build(int $sheetId, array $payload): Builder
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


            $query->orderByRaw("JSON_UNQUOTE(JSON_EXTRACT(data, '$.\"$field\"')) $direction");
        } else {
            $query->orderBy('row_index', 'asc');
        }

        return $query;
    }

    private function isValidFilter(array $filter): bool
    {
        return isset($filter['field'], $filter['operator'])
            && in_array(strtolower($filter['operator']), self::ALLOWED_OPERATORS);
    }

    private function applyFilter(Builder $query, array $filter): void
    {

        $field = "JSON_UNQUOTE(JSON_EXTRACT(data, '$.\"{$filter['field']}\"'))";
        $operator = strtolower($filter['operator']);
        $value = $filter['value'] ?? null;

        switch ($operator) {
            case 'in':
                if (is_array($value)) $query->whereRaw("$field IN (?)", [implode("','", $value)]);
                break;
            case 'not_in':
                if (is_array($value)) $query->whereRaw("$field NOT IN (?)", [implode("','", $value)]);
                break;
            case 'like':
                $query->whereRaw("$field LIKE ?", ["%{$value}%"]);
                break;
            case 'is_null':
                $query->whereRaw("($field IS NULL OR $field = '')");
                break;
            case 'not_null':
                $query->whereRaw("($field IS NOT NULL AND $field != '')");
                break;
            default:
                
                $query->whereRaw("$field $operator ?", [$value]);
                break;
        }
    }
}
