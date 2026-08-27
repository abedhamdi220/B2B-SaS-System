<?php

namespace Tests\Feature;

use App\Services\AiAssistantService;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class GeminiConfigurationContractTest extends TestCase
{
    public function test_default_ai_configuration_targets_gemini(): void
    {
        $this->assertSame('https://generativelanguage.googleapis.com', config('services.ai.base_url'));
        $this->assertSame('gemini-3.7-flash', config('services.ai.model'));
    }

    public function test_service_sends_a_generate_content_request_without_exposing_a_real_key(): void
    {
        Config::set('services.ai.key', 'test-key');
        Config::set('services.ai.base_url', 'https://generativelanguage.googleapis.com');
        Config::set('services.ai.model', 'gemini-3.7-flash');

        Http::fake([
            'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.7-flash:generateContent' => Http::response([
                'candidates' => [[
                    'content' => [
                        'parts' => [['text' => 'إجابة اختبارية آمنة']],
                    ],
                ]],
            ]),
        ]);

        $answer = app(AiAssistantService::class)->askQuestion('اختبار إعداد Gemini');

        $this->assertSame('إجابة اختبارية آمنة', $answer);
        Http::assertSent(function (Request $request): bool {
            return $request->url() === 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.7-flash:generateContent'
                && $request->hasHeader('x-goog-api-key', 'test-key')
                && data_get($request->data(), 'contents.0.parts.0.text') === 'اختبار إعداد Gemini';
        });
    }
}
