<?php

namespace Tests\Feature;

use App\Models\AiChat;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Config;
use Tests\TestCase;

class AiChatConfigurationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Config::set('services.ai.key', null);
        Config::set('services.ai.base_url', 'https://generativelanguage.googleapis.com');
        Config::set('services.ai.model', 'gemini-2.0-flash');
    }

    public function test_chat_can_be_initialized_when_ai_is_not_configured(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/ai/chats', ['title' => 'محادثة اختبار'])
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.title', 'محادثة اختبار');
    }

    public function test_question_returns_a_safe_service_status_when_ai_is_not_configured(): void
    {
        $user = User::factory()->create();
        $chat = AiChat::create([
            'user_id' => $user->id,
            'title' => 'محادثة اختبار',
        ]);

        $this->actingAs($user, 'sanctum')
            ->postJson("/api/ai/chats/{$chat->id}/ask", ['question' => 'ما حالة التقرير؟'])
            ->assertStatus(503)
            ->assertJson([
                'success' => false,
                'message' => 'خدمة المستشار الذكي غير مهيأة حالياً. يرجى التواصل مع مسؤول النظام.',
            ]);

        $this->assertDatabaseCount('ai_messages', 0);
    }
}
