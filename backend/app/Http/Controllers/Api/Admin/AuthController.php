<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\LoginRequest;
use App\Http\Requests\Admin\UpdatePasswordRequest;
use App\Http\Requests\Admin\UpdateProfileRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    /**
     * POST /api/admin/login
     * Tukar email + kata sandi dengan token Bearer Sanctum.
     */
    public function login(LoginRequest $request): JsonResponse
    {
        $user = User::whereRaw('lower(email) = ?', [strtolower($request->validated('email'))])->first();

        if (! $user || ! $user->active || ($request->is('api/admin/*') && $user->role !== 'admin') || ($user->role === 'member' && (! $user->member || ! $user->email_verified_at)) || ! Hash::check($request->validated('password'), $user->password)) {
            return response()->json([
                'message' => 'Email atau kata sandi salah.',
            ], Response::HTTP_UNAUTHORIZED);
        }

        $user->forceFill(['last_login_at' => now()])->save();
        $token = $user->createToken(substr($request->userAgent() ?: 'Portal', 0, 200));

        return response()->json([
            'token' => $token->plainTextToken,
            'expires_at' => $token->accessToken->expires_at?->toIso8601String(),
            'user' => new UserResource($user->load('avatar')),
        ]);
    }

    /**
     * GET /api/admin/me
     */
    public function me(Request $request): UserResource
    {
        return new UserResource($request->user()->load('avatar'));
    }

    /**
     * PUT /api/admin/profile
     * Ubah nama dan/atau avatar admin yang sedang masuk (E10-08).
     */
    public function updateProfile(UpdateProfileRequest $request): UserResource
    {
        $user = $request->user();
        $user->update($request->validated());

        return new UserResource($user->fresh()->load('avatar'));
    }

    /**
     * POST /api/admin/logout
     * Cabut token yang sedang dipakai saja (perangkat lain tetap masuk).
     */
    public function logout(Request $request): Response
    {
        $request->user()->currentAccessToken()->delete();

        return response()->noContent();
    }

    /**
     * PUT /api/admin/password
     * Ganti kata sandi, lalu cabut token di perangkat lain. Sesi saat ini tetap berlaku.
     */
    public function updatePassword(UpdatePasswordRequest $request): JsonResponse
    {
        $user = $request->user();
        $user->update(['password' => $request->validated('password')]);

        $user->tokens()
            ->whereKeyNot($user->currentAccessToken()->getKey())
            ->delete();

        return response()->json([
            'message' => 'Kata sandi berhasil diganti.',
        ]);
    }
}
