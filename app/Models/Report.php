<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;



class Report extends Model
{
   use HasFactory;

    protected $fillable = ['user_id', 'document_id', 'title', 'summary_data'];
    protected $casts = [ 'summary_data' => 'array' ];

    public function user(): BelongsTo { return $this->belongsTo(User::class); }
    public function document(): BelongsTo { return $this->belongsTo(Document::class); }
}
