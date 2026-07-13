<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('sheet_data', function (Blueprint $table) {
          $table->id();
            $table->foreignId('sheet_id')->constrained('document_sheets')->cascadeOnDelete();
            $table->unsignedInteger('row_index');
            $table->json('data'); // {"column_a": "value", "column_b": 123}
            $table->timestamps();

            // Index for faster queries later
            $table->index(['sheet_id', 'row_index']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('sheet_data');
    }
};
