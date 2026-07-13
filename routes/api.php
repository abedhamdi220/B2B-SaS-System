<?php

use App\Http\Controllers\Api\AiChatController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DocumentController;
use App\Http\Controllers\Api\DataCleansingController;
use App\Http\Controllers\Api\ExportController;
use App\Http\Controllers\Api\SheetQueryController;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Broadcast; 


Broadcast::routes(['middleware' => ['auth:sanctum']]);


Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);


Route::get('/documents/exports/download', [ExportController::class, 'download']);


Route::middleware('auth:sanctum')->group(function () {


    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/user', [AuthController::class, 'user']);


    Route::get('/documents', [DocumentController::class, 'index']);
    Route::post('/documents', [DocumentController::class, 'upload']);
    Route::get('/documents/{id}', [DocumentController::class, 'show']);



    Route::post('/sheets/{sheetId}/query', [SheetQueryController::class, 'queryData']);

    Route::post('/sheets/{sheetId}/cleanse', [DataCleansingController::class, 'cleanse']);

    Route::post('/sheets/{sheetId}/export', [ExportController::class, 'requestExport']);


    Route::get('/reports/summary', [ReportController::class, 'summary']);
    Route::get('/reports', [ReportController::class, 'index']);
    Route::get('/reports/{reportId}', [ReportController::class, 'show']);
    Route::post('/reports/{documentId}/generate', [ReportController::class, 'generate']);


    Route::post('/ai/chats', [AiChatController::class, 'store']);
    Route::post('/ai/chats/{chatId}/ask', [AiChatController::class, 'ask']);
    Route::get('/ai/chats/{chatId}', [AiChatController::class, 'show']);
});
