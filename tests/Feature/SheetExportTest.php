<?php

namespace Tests\Feature;

use App\Jobs\ProcessSheetExportJob;
use App\Models\Document;
use App\Models\DocumentSheet;
use App\Models\SheetData;
use App\Models\SheetExport;
use App\Models\User;
use App\Services\ExportService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Mockery;
use Tests\TestCase;

class SheetExportTest extends TestCase
{
    use RefreshDatabase;

    public function test_export_request_creates_a_persisted_operation_and_rejects_overlap(): void
    {
        Queue::fake();
        [$user, $sheet] = $this->sheetWithData();

        $this->actingAs($user)
            ->postJson("/api/sheets/{$sheet->id}/export")
            ->assertAccepted()
            ->assertJsonPath('data.export.status', SheetExport::STATUS_QUEUED);

        Queue::assertPushed(ProcessSheetExportJob::class, 1);

        $this->actingAs($user)
            ->postJson("/api/sheets/{$sheet->id}/export")
            ->assertUnprocessable();
    }

    public function test_successful_export_is_persisted_without_broadcasting(): void
    {
        Queue::fake();
        [, $sheet] = $this->sheetWithData();
        $export = SheetExport::create([
            'uuid' => (string) \Illuminate\Support\Str::uuid(),
            'user_id' => $sheet->document->user_id,
            'sheet_id' => $sheet->id,
            'status' => SheetExport::STATUS_QUEUED,
        ]);

        $exportService = Mockery::mock(ExportService::class);
        $exportService->shouldReceive('exportSheet')
            ->once()
            ->with($sheet->id)
            ->andReturn('exports/sheet_'.$sheet->id.'_123.xlsx');

        (new ProcessSheetExportJob($export->id))->handle($exportService);

        $export->refresh();
        $this->assertSame(SheetExport::STATUS_COMPLETED, $export->status);
        $this->assertSame('sheet_'.$sheet->id.'_123.xlsx', $export->file_name);
        $this->assertNotNull($export->completed_at);
        $this->assertNotNull($export->expires_at);
        Queue::assertNothingPushed();
    }

    public function test_completed_export_can_be_downloaded_using_its_persisted_identifier(): void
    {
        Storage::fake('local');
        [$user, $sheet] = $this->sheetWithData();
        $fileName = 'sheet_'.$sheet->id.'_123.xlsx';
        $filePath = 'exports/'.$fileName;
        Storage::disk('local')->put($filePath, 'test export content');

        $export = SheetExport::create([
            'uuid' => (string) \Illuminate\Support\Str::uuid(),
            'user_id' => $user->id,
            'sheet_id' => $sheet->id,
            'status' => SheetExport::STATUS_COMPLETED,
            'file_path' => $filePath,
            'file_name' => $fileName,
            'completed_at' => now(),
            'expires_at' => now()->addHour(),
        ]);

        $this->actingAs($user)
            ->get("/api/sheets/{$sheet->id}/exports/{$export->uuid}/download")
            ->assertOk()
            ->assertDownload($fileName);
    }

    private function sheetWithData(): array
    {
        $user = User::factory()->create();
        $document = Document::create([
            'user_id' => $user->id,
            'file_name' => 'export-test.xlsx',
            'file_path' => 'tests/export-test.xlsx',
            'status' => 'completed',
            'row_count' => 1,
        ]);
        $sheet = DocumentSheet::create([
            'document_id' => $document->id,
            'sheet_name' => 'Sheet 1',
            'status' => 'ready',
        ]);
        SheetData::create([
            'sheet_id' => $sheet->id,
            'row_index' => 2,
            'data' => ['name' => 'Amina', 'email' => 'amina@example.com'],
        ]);

        return [$user, $sheet];
    }
}
