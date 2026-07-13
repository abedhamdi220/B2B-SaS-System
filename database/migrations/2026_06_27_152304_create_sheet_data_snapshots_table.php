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
        Schema::create('sheet_data_snapshots', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sheet_id')->constrained('document_sheets')->cascadeOnDelete();

            // اسم اللقطة (مثال: before_trim_spaces_1680000000)
            $table->string('snapshot_name');

            $table->unsignedInteger('row_index');
            $table->json('data');
            $table->timestamps();

            // فهرس مركب لتسريع عمليات البحث والاسترجاع (Undo)
            $table->index(['sheet_id', 'snapshot_name']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('sheet_data_snapshots');
    }
};
