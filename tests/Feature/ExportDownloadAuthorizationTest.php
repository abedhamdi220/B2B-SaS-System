<?php

namespace Tests\Feature;

use App\Models\Document;
use App\Models\DocumentSheet;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ExportDownloadAuthorizationTest extends TestCase
{
    use RefreshDatabase;

    public function test_export_download_requires_authentication(): void
    {
        $sheet = $this->createSheetFor(User::factory()->create());
        $fileName = "sheet_{$sheet->id}_1700000000.xlsx";

        Storage::fake('local');
        Storage::disk('local')->put("exports/{$fileName}", 'export content');

        $this->getJson("/api/sheets/{$sheet->id}/exports/download?file={$fileName}")
            ->assertUnauthorized();
    }

    public function test_owner_can_download_only_their_export(): void
    {
        $owner = User::factory()->create();
        $sheet = $this->createSheetFor($owner);
        $fileName = "sheet_{$sheet->id}_1700000000.xlsx";

        Storage::fake('local');
        Storage::disk('local')->put("exports/{$fileName}", 'export content');

        $this->actingAs($owner, 'sanctum')
            ->get("/api/sheets/{$sheet->id}/exports/download?file={$fileName}")
            ->assertOk()
            ->assertDownload($fileName);
    }

    public function test_other_users_cannot_download_another_users_export(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();
        $sheet = $this->createSheetFor($owner);
        $fileName = "sheet_{$sheet->id}_1700000000.xlsx";

        Storage::fake('local');
        Storage::disk('local')->put("exports/{$fileName}", 'export content');

        $this->actingAs($otherUser, 'sanctum')
            ->getJson("/api/sheets/{$sheet->id}/exports/download?file={$fileName}")
            ->assertNotFound();
    }

    public function test_download_rejects_file_names_outside_the_expected_export_contract(): void
    {
        $owner = User::factory()->create();
        $sheet = $this->createSheetFor($owner);

        Storage::fake('local');
        Storage::disk('local')->put('exports/unrelated.xlsx', 'export content');

        $this->actingAs($owner, 'sanctum')
            ->getJson("/api/sheets/{$sheet->id}/exports/download?file=unrelated.xlsx")
            ->assertNotFound();
    }

    private function createSheetFor(User $user): DocumentSheet
    {
        $document = Document::create([
            'user_id' => $user->id,
            'file_name' => 'source.csv',
            'file_path' => 'documents/source.csv',
            'status' => 'completed',
            'row_count' => 1,
        ]);

        return DocumentSheet::create([
            'document_id' => $document->id,
            'sheet_name' => 'Sheet 1',
            'status' => 'ready',
        ]);
    }
}
