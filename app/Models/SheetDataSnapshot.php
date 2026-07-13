<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SheetDataSnapshot extends Model
{
    use HasFactory;

    protected $fillable = ['sheet_id', 'snapshot_name', 'row_index', 'data'];

  
    protected $casts = [
        'data' => 'array'
    ];

    public function sheet(): BelongsTo
    {
        return $this->belongsTo(DocumentSheet::class, 'sheet_id');
    }
}
