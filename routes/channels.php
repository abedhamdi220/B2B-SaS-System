<?php

use Illuminate\Support\Facades\Broadcast;

/*
|--------------------------------------------------------------------------
| Broadcast Channels
|--------------------------------------------------------------------------
|
| Here you may register all of the event broadcasting channels that your
| application supports. The given channel authorization callbacks are
| used to check if an authenticated user can listen to the channel.
|
*/

// [تفعيل وتأمين]: قناة البث الخاصة بالمستخدم باستخدام Sanctum Guard
Broadcast::channel('user.{id}', function ($user, $id) {
    $authenticatedUser = request()->user('sanctum') ?? $user;

    return $authenticatedUser !== null && (int) $authenticatedUser->id === (int) $id;
});
