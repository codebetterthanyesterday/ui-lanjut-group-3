<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class PortalAccess
{
    public function handle(Request $request, Closure $next, string $area = 'auth')
    {
        $user = $request->user();
        abort_unless($user->active && ($user->role === 'admin' || ($user->role === 'member' && $user->email_verified_at && $user->member)), 401);
        if ($area === 'admin') {
            abort_unless($user->role === 'admin', 403);
        }
        if ($area === 'member') {
            abort_unless($user->member, 403);
        }

        return $next($request);
    }
}
