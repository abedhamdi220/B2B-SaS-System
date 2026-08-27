<?php

namespace App\Engines;

use App\Models\SheetData;
use Illuminate\Database\Eloquent\Builder;

class QueryEngine
{
    public const ALLOWED_OPERATORS = [
        '=', '!=', '>', '<', '>=', '<=', 'like', 'in', 'not_in', 'is_null', 'not_null',
    ];

    private const MAX_IN_VALUES = 100;

    public function build(int $sheetId, array $payload): Builder
    {
        $query = SheetData::query()->where('sheet_id', $sheetId);

        if (! empty($payload['search'])) {
            // Search remains broad by design; specific filters below should be used for precise results.
            $query->whereRaw('data LIKE ?', ['%'.(string) $payload['search'].'%']);
        }

        if (! empty($payload['filters']) && is_array($payload['filters'])) {
            foreach ($payload['filters'] as $filter) {
                if ($this->isValidFilter($filter)) {
                    $this->applyFilter($query, $filter);
                }
            }
        }

        if (! empty($payload['sort']['field']) && is_string($payload['sort']['field'])) {
            $direction = strtolower($payload['sort']['dir'] ?? 'asc') === 'desc' ? 'desc' : 'asc';
            $query->orderByRaw('JSON_UNQUOTE(JSON_EXTRACT(data, ?)) '.$direction, [
                $this->jsonPath($payload['sort']['field']),
            ]);
        } else {
            $query->orderBy('row_index');
        }

        return $query;
    }

    private function isValidFilter(mixed $filter): bool
    {
        if (! is_array($filter)) {
            return false;
        }

        $operator = strtolower((string) ($filter['operator'] ?? ''));

        if (! isset($filter['field']) || ! is_string($filter['field']) || trim($filter['field']) === '') {
            return false;
        }

        if (mb_strlen($filter['field']) > 128 || ! in_array($operator, self::ALLOWED_OPERATORS, true)) {
            return false;
        }

        return in_array($operator, ['is_null', 'not_null'], true) || array_key_exists('value', $filter);
    }

    private function applyFilter(Builder $query, array $filter): void
    {
        $path = $this->jsonPath($filter['field']);
        $operator = strtolower($filter['operator']);
        $value = $filter['value'] ?? null;
        $unquotedExpression = 'JSON_UNQUOTE(JSON_EXTRACT(data, ?))';
        $jsonExpression = 'JSON_EXTRACT(data, ?)';

        switch ($operator) {
            case 'in':
            case 'not_in':
                if (! is_array($value) || $value === [] || count($value) > self::MAX_IN_VALUES) {
                    return;
                }

                $placeholders = implode(', ', array_fill(0, count($value), '?'));
                $sqlOperator = $operator === 'in' ? 'IN' : 'NOT IN';
                $query->whereRaw(
                    "{$unquotedExpression} {$sqlOperator} ({$placeholders})",
                    array_merge([$path], array_values($value)),
                );
                break;

            case 'like':
                $query->whereRaw("{$unquotedExpression} LIKE ?", [$path, '%'.(string) $value.'%']);
                break;

            case 'is_null':
                // JSON null, a missing key, and an empty string are all treated as empty values.
                $query->whereRaw(
                    "({$jsonExpression} IS NULL OR JSON_TYPE({$jsonExpression}) = 'NULL' OR {$unquotedExpression} = '')",
                    [$path, $path, $path],
                );
                break;

            case 'not_null':
                $query->whereRaw(
                    "({$jsonExpression} IS NOT NULL AND JSON_TYPE({$jsonExpression}) != 'NULL' AND {$unquotedExpression} != '')",
                    [$path, $path, $path],
                );
                break;

            case '>':
            case '<':
            case '>=':
            case '<=':
                if (! is_numeric($value)) {
                    return;
                }

                // The source spreadsheet can contain text and numbers in the same JSON column.
                // Restrict comparison to numeric cells before applying a decimal comparison.
                $query->whereRaw(
                    "({$unquotedExpression} REGEXP '^[+-]?[0-9]+(\\\\.[0-9]+)?$'"
                    ." AND CAST({$unquotedExpression} AS DECIMAL(30, 10)) {$operator} ?)",
                    [$path, $path, (string) $value],
                );
                break;

            default:
                $query->whereRaw("{$unquotedExpression} {$operator} ?", [$path, $value]);
                break;
        }
    }

    private function jsonPath(string $field): string
    {
        $escapedField = str_replace(['\\', '"'], ['\\\\', '\\"'], trim($field));

        return '$."'.$escapedField.'"';
    }
}
