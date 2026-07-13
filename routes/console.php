<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DocumentController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\AiChatController;

/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
*/

// مسارات المصادقة (Auth)
Route::prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
});

// المسارات المحمية
Route::middleware('auth:sanctum')->group(function () {
    // تسجيل الخروج وجلب بيانات المستخدم
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/auth/user', [AuthController::class, 'user']);

    // مسارات الوثائق (الملفات)
    Route::apiResource('documents', DocumentController::class)->only(['index', 'store', 'show']);

    // مسارات التقارير والبيانات
    Route::prefix('documents/{document}')->group(function () {
        Route::get('/data', [ReportController::class, 'getDocumentData']);
        Route::post('/reports', [ReportController::class, 'generate']);
    });
    Route::get('/reports/{report}', [ReportController::class, 'show']);

    // مسارات المستشار الذكي (AI)
    Route::prefix('ai')->group(function () {
        Route::post('/chats', [AiChatController::class, 'store']);
        Route::get('/chats/{chat}', [AiChatController::class, 'show']);
        Route::post('/chats/{chat}/ask', [AiChatController::class, 'ask']);
    });
});
