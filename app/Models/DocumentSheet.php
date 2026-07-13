<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class DocumentSheet extends Model
{
    use HasFactory;

    
    protected $fillable = ['document_id', 'sheet_name', 'status'];

    public function document(): BelongsTo
    {
        return $this->belongsTo(Document::class);
    }

    public function dataRows(): HasMany
    {
        return $this->hasMany(SheetData::class, 'sheet_id');
    }

   
    public function snapshots(): HasMany
    {
        return $this->hasMany(SheetDataSnapshot::class, 'sheet_id');
    }
}
