<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('data_cleansing_operations', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('sheet_id')->constrained('document_sheets')->cascadeOnDelete();
            $table->string('action', 40);
            $table->string('column', 128);
            $table->text('default_value')->nullable();
            $table->string('snapshot_name')->unique();
            $table->string('status', 20)->default('queued');
            $table->unsignedInteger('total_rows')->default(0);
            $table->unsignedInteger('processed_rows')->default(0);
            $table->unsignedInteger('affected_rows')->default(0);
            $table->unsignedInteger('snapshot_processed_rows')->default(0);
            $table->unsignedBigInteger('snapshot_last_row_id')->nullable();
            $table->unsignedBigInteger('last_row_id')->nullable();
            $table->unsignedSmallInteger('batch_size')->default(250);
            $table->string('error_code', 80)->nullable();
            $table->string('error_message', 500)->nullable();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();

            $table->index(['sheet_id', 'status']);
            $table->index(['user_id', 'status']);
        });

        Schema::create('data_cleansing_seen_values', function (Blueprint $table) {
            $table->id();
            $table->foreignId('operation_id')->constrained('data_cleansing_operations')->cascadeOnDelete();
            $table->char('value_hash', 64);
            $table->timestamps();

            $table->unique(['operation_id', 'value_hash']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('data_cleansing_seen_values');
        Schema::dropIfExists('data_cleansing_operations');
    }
};
