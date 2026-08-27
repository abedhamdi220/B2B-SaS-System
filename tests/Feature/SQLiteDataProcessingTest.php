<?php

namespace Tests\Feature;

use App\Actions\Analysis\ProfileDatasetAction;
use App\Actions\Ingestion\ExtractAndChunkDataAction;
use App\Engines\DataCleansingEngine;
use App\Engines\DataProfilingEngine;
use App\Models\Document;
use App\Models\DocumentSheet;
use App\Models\Report;
use App\Models\SheetData;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class SQLiteDataProcessingTest extends TestCase
{
    use RefreshDatabase;

    public function test_profiling_and_automatic_report_work_with_sqlite(): void
    {
        [$document, $sheet] = $this->createDocumentWithSheet();
        $this->createRows($sheet, [
            ['city' => 'Damascus', 'amount' => '1200'],
            ['city' => 'Aleppo', 'amount' => '950'],
            ['city' => 'Damascus', 'amount' => '1000'],
        ]);

        $schema = ['city' => 'categorical', 'amount' => 'numeric'];
        $profile = app(DataProfilingEngine::class)->profile($sheet->id, $schema);

        $this->assertSame(3, $profile['meta']['total_rows']);
        $this->assertSame(3, $profile['numeric_stats']['amount']['count']);
        $this->assertSame(3150.0, $profile['numeric_stats']['amount']['sum']);
        $this->assertSame(1050.0, $profile['numeric_stats']['amount']['average']);
        $this->assertSame(2, $profile['categorical_stats']['city']['distinct_count']);
        $this->assertSame('Damascus', $profile['categorical_stats']['city']['top_values'][0]['category']);

        $document->forceFill(['detected_schemas' => [$sheet->id => $schema]])->save();
        app(ProfileDatasetAction::class)->handle($document->fresh(), fn (Document $result) => $result);

        $report = Report::query()->sole();
        $document->refresh();

        $this->assertSame($sheet->id, $report->summary_data['Sheet 1']['meta']['sheet_id']);
        $this->assertSame($sheet->id, $document->profile_data['Sheet 1']['meta']['sheet_id']);
        $this->assertSame($report->id, $document->profile_report_id);
    }

    public function test_query_endpoint_supports_sqlite_search_filters_and_sorting(): void
    {
        [$document, $sheet] = $this->createDocumentWithSheet();
        $this->createRows($sheet, [
            ['city' => 'Damascus', 'amount' => '1200', 'customer' => 'Acme'],
            ['city' => 'Aleppo', 'amount' => '950', 'customer' => 'Beta'],
            ['city' => 'Damascus', 'amount' => '1000', 'customer' => 'Gamma'],
        ]);

        $this->actingAs($document->user, 'sanctum')
            ->postJson("/api/sheets/{$sheet->id}/query", [
                'search' => 'Acme',
                'per_page' => 15,
            ])
            ->assertOk()
            ->assertJsonCount(1, 'data.data')
            ->assertJsonPath('data.data.0.data.customer', 'Acme');

        $this->actingAs($document->user, 'sanctum')
            ->postJson("/api/sheets/{$sheet->id}/query", [
                'filters' => [[
                    'field' => 'city',
                    'operator' => 'in',
                    'value' => ['Damascus'],
                ]],
                'sort' => ['field' => 'customer', 'dir' => 'desc'],
                'per_page' => 15,
            ])
            ->assertOk()
            ->assertJsonCount(2, 'data.data')
            ->assertJsonPath('data.data.0.data.customer', 'Gamma');
    }

    public function test_data_cleansing_operations_work_with_sqlite(): void
    {
        [, $sheet] = $this->createDocumentWithSheet();
        $rows = $this->createRows($sheet, [
            ['name' => '  Acme   Corp ', 'status' => null, 'code' => 'A'],
            ['name' => 'Beta', 'status' => '', 'code' => 'A'],
            ['name' => 'Gamma', 'status' => 'ready', 'code' => 'B'],
        ]);
        $engine = app(DataCleansingEngine::class);

        $this->assertSame(1, $engine->trimSpaces($sheet->id, 'name'));
        $this->assertSame(2, $engine->fillNulls($sheet->id, 'status', 'pending'));
        $this->assertSame(1, $engine->removeDuplicates($sheet->id, 'code'));

        $this->assertSame('Acme Corp', $rows[0]->fresh()->data['name']);
        $this->assertSame('pending', $rows[0]->fresh()->data['status']);
        $this->assertSame(2, SheetData::query()->where('sheet_id', $sheet->id)->count());
    }

    public function test_csv_ingestion_assigns_a_fallback_sheet_name(): void
    {
        Storage::fake('local');
        $user = User::factory()->create();
        $document = Document::create([
            'user_id' => $user->id,
            'file_name' => 'dataset.csv',
            'file_path' => 'documents/dataset.csv',
            'status' => 'processing',
            'row_count' => 0,
        ]);

        Storage::disk('local')->put(
            $document->file_path,
            implode(PHP_EOL, ['customer,amount', 'Acme,1200', 'Beta,950', ''])
        );

        app(ExtractAndChunkDataAction::class)->handle($document, fn (Document $result) => $result);

        $sheet = DocumentSheet::query()->sole();

        $this->assertSame('Sheet 1', $sheet->sheet_name);
        $this->assertSame(2, SheetData::query()->where('sheet_id', $sheet->id)->count());
        $this->assertSame(2, $document->fresh()->row_count);
    }

    private function createDocumentWithSheet(): array
    {
        $user = User::factory()->create();
        $document = Document::create([
            'user_id' => $user->id,
            'file_name' => 'dataset.csv',
            'file_path' => 'documents/dataset.csv',
            'status' => 'completed',
            'row_count' => 0,
        ]);
        $sheet = DocumentSheet::create([
            'document_id' => $document->id,
            'sheet_name' => 'Sheet 1',
            'status' => 'ready',
        ]);

        return [$document, $sheet];
    }

    private function createRows(DocumentSheet $sheet, array $rows): array
    {
        return array_map(
            fn (array $data, int $index): SheetData => SheetData::create([
                'sheet_id' => $sheet->id,
                'row_index' => $index + 1,
                'data' => $data,
            ]),
            $rows,
            array_keys($rows)
        );
    }
}
