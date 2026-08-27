<?php

namespace Tests\Feature;

use App\Jobs\ProcessDataCleansingBatchJob;
use App\Models\DataCleansingOperation;
use App\Models\Document;
use App\Models\DocumentSheet;
use App\Models\SheetData;
use App\Models\SheetDataSnapshot;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class DataCleansingOperationTest extends TestCase
{
    use RefreshDatabase;

    public function test_cleanse_request_creates_a_trackable_operation_and_rejects_overlap(): void
    {
        Queue::fake();
        [$user, $sheet] = $this->sheetWithRows([
            ['name' => '  Amina  '],
            ['name' => 'Omar'],
        ]);

        $response = $this->actingAs($user)->postJson("/api/sheets/{$sheet->id}/cleanse", [
            'action' => 'trim_spaces',
            'column' => 'name',
        ]);

        $response
            ->assertAccepted()
            ->assertJsonPath('data.operation.status', DataCleansingOperation::STATUS_QUEUED)
            ->assertJsonPath('data.operation.total_rows', 2);

        $operation = DataCleansingOperation::firstOrFail();
        Queue::assertPushed(ProcessDataCleansingBatchJob::class, 1);

        $this->actingAs($user)
            ->postJson("/api/sheets/{$sheet->id}/cleanse", [
                'action' => 'trim_spaces',
                'column' => 'name',
            ])
            ->assertUnprocessable();

        $this->assertSame(DataCleansingOperation::STATUS_QUEUED, $operation->fresh()->status);
    }

    public function test_failed_operation_can_be_resumed_from_its_last_completed_batch(): void
    {
        Queue::fake();
        [$user, $sheet] = $this->sheetWithRows([
            ['name' => 'Amina'],
            ['name' => 'Omar'],
        ]);
        $operation = $this->operation($sheet, 'trim_spaces', 'name');
        $operation->update([
            'status' => DataCleansingOperation::STATUS_FAILED,
            'processed_rows' => 1,
            'last_row_id' => SheetData::orderBy('id')->firstOrFail()->id,
        ]);

        $this->actingAs($user)
            ->postJson("/api/sheets/{$sheet->id}/cleanse-operations/{$operation->uuid}/resume")
            ->assertAccepted()
            ->assertJsonPath('data.operation.status', DataCleansingOperation::STATUS_QUEUED)
            ->assertJsonPath('data.operation.processed_rows', 1);

        $this->assertSame(DataCleansingOperation::STATUS_QUEUED, $operation->fresh()->status);
        Queue::assertPushed(ProcessDataCleansingBatchJob::class, 1);
    }

    public function test_trim_spaces_is_snapshotted_processed_and_completed_in_short_jobs(): void
    {
        Queue::fake();
        [, $sheet] = $this->sheetWithRows([
            ['name' => '  Amina  '],
            ['name' => 'Omar'],
            ['name' => '  Sara'],
        ]);

        $operation = $this->operation($sheet, 'trim_spaces', 'name');
        $job = new ProcessDataCleansingBatchJob($operation->id);

        $job->handle();
        $operation->refresh();
        $this->assertSame(DataCleansingOperation::STATUS_SNAPSHOTTING, $operation->status);
        $this->assertSame(2, $operation->snapshot_processed_rows);

        $job->handle();
        $operation->refresh();
        $this->assertSame(3, $operation->snapshot_processed_rows);
        $this->assertSame(3, SheetDataSnapshot::count());

        $job->handle();
        $operation->refresh();
        $this->assertSame(DataCleansingOperation::STATUS_PROCESSING, $operation->status);
        $this->assertSame(2, $operation->processed_rows);
        $this->assertSame(1, $operation->affected_rows);

        $job->handle();
        $operation->refresh();
        $this->assertSame(3, $operation->processed_rows);
        $this->assertSame(2, $operation->affected_rows);

        $job->handle();
        $operation->refresh();
        $this->assertSame(DataCleansingOperation::STATUS_COMPLETED, $operation->status);
        $this->assertSame(100, $operation->progressPercent());
        $this->assertSame('Amina', SheetData::orderBy('id')->first()->data['name']);
        $this->assertSame('Sara', SheetData::orderByDesc('id')->first()->data['name']);
    }

    public function test_remove_duplicates_preserves_the_first_non_empty_value_across_batches(): void
    {
        Queue::fake();
        [, $sheet] = $this->sheetWithRows([
            ['email' => 'same@example.com'],
            ['email' => 'same@example.com'],
            ['email' => 'other@example.com'],
            ['email' => null],
        ]);

        $operation = $this->operation($sheet, 'remove_duplicates', 'email');
        $job = new ProcessDataCleansingBatchJob($operation->id);

        $job->handle(); // First snapshot batch
        $job->handle(); // Second snapshot batch
        $job->handle(); // First cleaning batch
        $job->handle(); // Second cleaning batch
        $job->handle(); // Completion

        $operation->refresh();
        $this->assertSame(DataCleansingOperation::STATUS_COMPLETED, $operation->status);
        $this->assertSame(1, $operation->affected_rows);
        $this->assertSame(3, SheetData::where('sheet_id', $sheet->id)->count());
    }

    private function sheetWithRows(array $rows): array
    {
        $user = User::factory()->create();
        $document = Document::create([
            'user_id' => $user->id,
            'file_name' => 'cleaning-test.xlsx',
            'file_path' => 'tests/cleaning-test.xlsx',
            'status' => 'completed',
            'row_count' => count($rows),
        ]);
        $sheet = DocumentSheet::create([
            'document_id' => $document->id,
            'sheet_name' => 'Sheet 1',
            'status' => 'ready',
        ]);

        foreach ($rows as $index => $data) {
            SheetData::create([
                'sheet_id' => $sheet->id,
                'row_index' => $index + 2,
                'data' => $data,
            ]);
        }

        return [$user, $sheet];
    }

    private function operation(DocumentSheet $sheet, string $action, string $column): DataCleansingOperation
    {
        return DataCleansingOperation::create([
            'uuid' => (string) \Illuminate\Support\Str::uuid(),
            'user_id' => $sheet->document->user_id,
            'sheet_id' => $sheet->id,
            'action' => $action,
            'column' => $column,
            'snapshot_name' => 'test_snapshot_'.\Illuminate\Support\Str::uuid(),
            'status' => DataCleansingOperation::STATUS_QUEUED,
            'total_rows' => $sheet->dataRows()->count(),
            'batch_size' => 2,
        ]);
    }
}
