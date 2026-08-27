<?php

namespace App\Engines;

use App\Models\SheetData;

class DataCleansingEngine
{
    public function trimSpaces(int $sheetId, string $column): int
    {
        return $this->transformRows($sheetId, $column, function (mixed $value): array {
            if (! is_string($value)) {
                return [false, $value];
            }

            $trimmed = preg_replace('/\\s+/u', ' ', trim($value));

            return [$trimmed !== $value, $trimmed];
        });
    }

    public function fillNulls(int $sheetId, string $column, string $defaultValue): int
    {
        return $this->transformRows($sheetId, $column, function (mixed $value, bool $exists) use ($defaultValue): array {
            $shouldFill = ! $exists || $value === null || $value === '';

            return [$shouldFill, $shouldFill ? $defaultValue : $value];
        });
    }

    public function removeDuplicates(int $sheetId, string $column): int
    {
        $seen = [];
        $duplicateIds = [];

        SheetData::query()
            ->where('sheet_id', $sheetId)
            ->orderBy('id')
            ->chunkById(500, function ($rows) use ($column, &$seen, &$duplicateIds): void {
                foreach ($rows as $row) {
                    $data = $row->data;

                    if (! array_key_exists($column, $data) || $data[$column] === null) {
                        continue;
                    }

                    $identity = $this->valueIdentity($data[$column]);

                    if (array_key_exists($identity, $seen)) {
                        $duplicateIds[] = $row->id;

                        continue;
                    }

                    $seen[$identity] = true;
                }
            });

        return $duplicateIds === [] ? 0 : SheetData::query()->whereIn('id', $duplicateIds)->delete();
    }

    private function transformRows(int $sheetId, string $column, callable $transform): int
    {
        $updatedRows = 0;

        SheetData::query()
            ->where('sheet_id', $sheetId)
            ->orderBy('id')
            ->chunkById(500, function ($rows) use ($column, $transform, &$updatedRows): void {
                foreach ($rows as $row) {
                    $data = $row->data;
                    $exists = array_key_exists($column, $data);
                    [$shouldUpdate, $newValue] = $transform($data[$column] ?? null, $exists);

                    if (! $shouldUpdate) {
                        continue;
                    }

                    $data[$column] = $newValue;
                    $row->updateQuietly(['data' => $data]);
                    $updatedRows++;
                }
            });

        return $updatedRows;
    }

    private function valueIdentity(mixed $value): string
    {
        if (is_scalar($value)) {
            return get_debug_type($value).':'.(string) $value;
        }

        return get_debug_type($value).':'.json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
}
