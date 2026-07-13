<?php

namespace App\Actions\Analysis;

use App\Models\Document;
use App\Engines\SchemaDetectionEngine;
use Closure;
use Illuminate\Support\Facades\Log;

class DetectSchemaAction
{
    public function __construct(private SchemaDetectionEngine $schemaEngine)
    {
    }


    public function handle(Document $document, Closure $next)
    {
        Log::info("جاري اكتشاف أنواع الأعمدة رياضياً...", ['document_id' => $document->id]);

        $detectedSchemas = [];

        foreach ($document->sheets as $sheet) {
            
            $firstRow = $sheet->dataRows()->first();
            if (!$firstRow) continue;

            $dataArray = is_string($firstRow->data) ? json_decode($firstRow->data, true) : $firstRow->data;
            $columns = array_keys($dataArray);

           
            $schema = $this->schemaEngine->detect($sheet->id, $columns);
            $detectedSchemas[$sheet->id] = $schema;
        }

       
        $document->detected_schemas = $detectedSchemas;

        return $next($document);
    }
}
