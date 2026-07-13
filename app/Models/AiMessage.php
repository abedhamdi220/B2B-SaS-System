<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;



class AiMessage extends Model
{
        use HasFactory;

    protected $fillable = ['ai_chat_id', 'role', 'content'];

    public function chat(): BelongsTo { return $this->belongsTo(AiChat::class, 'ai_chat_id'); }

}
