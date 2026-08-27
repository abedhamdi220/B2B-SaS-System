<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AiChat;
use App\Models\AiMessage;
use App\Services\AiAssistantService;
use App\Traits\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rule;
use Throwable;

class AiChatController extends Controller
{
    use ApiResponse;

    public function __construct(private AiAssistantService $aiService) {}

    public function store(Request $request)
    {
        $request->validate([
            'document_id' => [
                'nullable',
                Rule::exists('documents', 'id')->where(function ($query) use ($request) {
                    return $query->where('user_id', $request->user()->id);
                }),
            ],
            'title' => 'nullable|string',
        ]);

        $chat = AiChat::where('user_id', $request->user()->id)
            ->where('document_id', $request->document_id)
            ->latest()
            ->first();

        if (! $chat) {
            $chat = AiChat::create([
                'user_id' => $request->user()->id,
                'document_id' => $request->document_id,
                'title' => $request->title ?? 'محادثة جديدة',
            ]);
        }

        $chat->load(['messages' => function ($q) {
            $q->orderBy('created_at', 'asc');
        }]);

        return $this->successResponse($chat, 'تم تهيئة المحادثة بنجاح.', 200);
    }

    public function ask(Request $request, $chatId)
    {
        $request->validate([
            'question' => 'required|string|max:1000',
        ]);

        $chat = AiChat::where('user_id', $request->user()->id)
            ->with('document')
            ->findOrFail($chatId);

        if (! $this->aiService->isConfigured()) {
            return $this->errorResponse('خدمة المستشار الذكي غير مهيأة حالياً. يرجى التواصل مع مسؤول النظام.', 503);
        }

        $question = trim($request->string('question')->toString());

        // Save the new question first, but exclude it from history because the service
        // appends the current question separately as the final user message.
        $userMessage = AiMessage::create([
            'ai_chat_id' => $chat->id,
            'role' => 'user',
            'content' => $question,
        ]);

        $history = $chat->messages()
            ->whereKeyNot($userMessage->id)
            ->latest('id')
            ->limit(20)
            ->get(['role', 'content'])
            ->reverse()
            ->values()
            ->toArray();

        try {

            $answer = $this->aiService->askQuestion($question, $history, $chat->document);

            $assistantMessage = AiMessage::create([
                'ai_chat_id' => $chat->id,
                'role' => 'assistant',
                'content' => $answer,
            ]);

            return $this->successResponse([
                'question' => $question,
                'answer' => $answer,
                'message_id' => $assistantMessage->id,
            ]);

        } catch (Throwable $e) {
            Log::error('AI chat request failed.', [
                'chat_id' => $chat->id,
                'user_id' => $request->user()->id,
                'exception' => $e,
            ]);

            return $this->errorResponse('تعذر الحصول على إجابة من المستشار الذكي حالياً. يرجى المحاولة لاحقاً.', 502);
        }
    }

    public function show(Request $request, $chatId)
    {
        $chat = AiChat::where('user_id', $request->user()->id)
            ->with(['messages' => function ($q) {
                $q->orderBy('created_at', 'asc');
            }])
            ->findOrFail($chatId);

        return $this->successResponse($chat);
    }
}
