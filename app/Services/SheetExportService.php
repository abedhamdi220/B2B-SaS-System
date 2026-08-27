<?php

namespace App\Services;

use App\Models\DocumentSheet;
use App\Models\SheetExport;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class SheetExportService
{
    public function start(int $userId, int $sheetId): SheetExport
    {
        return DB::transaction(function () use ($userId, $sheetId) {
            $sheet = DocumentSheet::query()
                ->whereHas('document', fn ($query) => $query->where('user_id', $userId))
                ->lockForUpdate()
                ->findOrFail($sheetId);

            $activeExport = SheetExport::query()
                ->where('sheet_id', $sheet->id)
                ->whereIn('status', [SheetExport::STATUS_QUEUED, SheetExport::STATUS_PROCESSING])
                ->latest('id')
                ->first();

            if ($activeExport) {
                throw ValidationException::withMessages([
                    'sheet' => ['يوجد تصدير جارٍ لهذه الورقة.'],
                ]);
            }

            return SheetExport::create([
                'uuid' => (string) Str::uuid(),
                'user_id' => $userId,
                'sheet_id' => $sheet->id,
                'status' => SheetExport::STATUS_QUEUED,
            ]);
        }, 3);
    }
}
