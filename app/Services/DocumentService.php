<?php

namespace App\Services;

use App\Models\Document;
use Illuminate\Http\UploadedFile;
use App\Jobs\ProcessDatasetJob; 

class DocumentService
{

    public function uploadAndProcess(UploadedFile $file, int $userId): Document
    {

        $path = $file->store('documents/' . $userId, 'local');


        $document = Document::create([
            'user_id' => $userId,
            'file_name' => $file->getClientOriginalName(),
            'file_path' => $path,
            'status' => 'pending',
        ]);


        ProcessDatasetJob::dispatch($document);

        return $document;
    }
}
