<?php

namespace App\Jobs;

use App\Models\Document;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Pipeline\Pipeline;
use Illuminate\Support\Facades\Log;

// استدعاء الإجراءات (Actions) التي ستمر بها البيانات
use App\Actions\Ingestion\ExtractAndChunkDataAction;
use App\Actions\Analysis\DetectSchemaAction;
use App\Actions\Analysis\ProfileDatasetAction;
use App\Actions\Analysis\GenerateDeterministicInsightsAction;

class ProcessDatasetJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    // السماح بوقت تنفيذ طويل لمعالجة الملايين من الصفوف
    public $timeout = 1200;

    public function __construct(public Document $document) {}

    public function handle(Pipeline $pipeline): void
    {

        $this->document->update(['status' => 'processing']);

        try {

            $pipeline->send($this->document)
                ->through([
                    ExtractAndChunkDataAction::class,
                    DetectSchemaAction::class,
                    ProfileDatasetAction::class,
                    GenerateDeterministicInsightsAction::class
                ])
                ->then(function (Document $document) {

                    $document->update(['status' => 'completed']);
                    Log::info("تمت معالجة الملف بنجاح.", ['document_id' => $document->id]);
                });
      } catch (\Throwable $e) {
            Log::error('خطأ في معالجة الملف ID ' . $this->document->id . ': ' . $e->getMessage());

            $safeErrorMessage = \Illuminate\Support\Str::limit($e->getMessage(), 200);


            \App\Models\Document::where('id', $this->document->id)->update([
                'status' => 'failed',
                'error_message' => 'حدث خطأ: ' . $safeErrorMessage,
            ]);
        }
    }
}
