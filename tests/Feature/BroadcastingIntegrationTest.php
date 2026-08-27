<?php

namespace Tests\Feature;

use App\Events\CleansingCompleted;
use App\Events\CleansingFailed;
use App\Events\ExportCompleted;
use App\Models\User;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class BroadcastingIntegrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_owner_can_authorize_their_private_user_channel(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('broadcast-test')->plainTextToken;

        $this->withToken($token)
            ->postJson('/api/broadcasting/auth', [
                'socket_id' => '1234.5678',
                'channel_name' => 'private-user.'.$user->id,
            ])
            ->assertOk()
            ->assertJsonStructure(['auth']);
    }

    public function test_other_user_cannot_authorize_a_private_channel_they_do_not_own(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();
        $token = $otherUser->createToken('broadcast-test')->plainTextToken;

        $this->withToken($token)
            ->postJson('/api/broadcasting/auth', [
                'socket_id' => '1234.5678',
                'channel_name' => 'private-user.'.$owner->id,
            ])
            ->assertForbidden();
    }

    public function test_sanctum_guard_is_available_to_broadcast_channel_authorization(): void
    {
        Route::middleware('auth:sanctum')->get('/broadcasting-guard-probe', function (Request $request) {
            return response()->json([
                'default_user_id' => $request->user()?->id,
                'sanctum_user_id' => $request->user('sanctum')?->id,
            ]);
        });

        $user = User::factory()->create();
        $token = $user->createToken('broadcast-test')->plainTextToken;

        $this->withToken($token)
            ->getJson('/broadcasting-guard-probe')
            ->assertOk()
            ->assertJsonPath('sanctum_user_id', $user->id);
    }

    public function test_export_and_cleansing_events_share_the_expected_private_channel_contract(): void
    {
        $export = new ExportCompleted(7, 42, '/api/sheets/42/exports/download?file=export.xlsx', 'export.xlsx');
        $completed = new CleansingCompleted(7, 42, 3);
        $failed = new CleansingFailed(7, 42);

        foreach ([$export, $completed, $failed] as $event) {
            $channel = $event->broadcastOn()[0];

            $this->assertInstanceOf(PrivateChannel::class, $channel);
            $this->assertSame('private-user.7', $channel->name);
        }

        $this->assertSame('export.completed', $export->broadcastAs());
        $this->assertSame('cleansing.completed', $completed->broadcastAs());
        $this->assertSame('cleansing.failed', $failed->broadcastAs());
    }
}
