<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('documents', function (Blueprint $table) {
            // إضافة الأعمدة الخاصة بنتائج التحليل
            $table->json('detected_schemas')->nullable()->after('status');
            $table->json('profile_data')->nullable()->after('detected_schemas');
            $table->unsignedBigInteger('profile_report_id')->nullable()->after('profile_data');
        });
    }

    public function down(): void
    {
        Schema::table('documents', function (Blueprint $table) {
            $table->dropColumn([
                'detected_schemas',
                'profile_data',
                'profile_report_id'
            ]);
        });
    }
};
