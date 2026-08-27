<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Document extends Model
{
    use HasFactory;

    protected $fillable = ['user_id', 'file_name', 'file_path', 'status', 'row_count', 'error_message'];

    protected $casts = [
        'detected_schemas' => 'array',
        'profile_data' => 'array',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function sheets(): HasMany
    {
        return $this->hasMany(DocumentSheet::class);
    }

    public function reports(): HasMany
    {
        return $this->hasMany(Report::class);
    }

    public function chats(): HasMany
    {
        return $this->hasMany(AiChat::class);
    }
}
