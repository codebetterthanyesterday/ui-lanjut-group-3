<?php

use App\Http\Controllers\Api\Admin\AuthController;
use App\Http\Controllers\Api\Admin\MemberController as AdminMemberController;
use App\Http\Controllers\Api\Admin\ProjectController as AdminProjectController;
use App\Http\Controllers\Api\MemberController;
use App\Http\Controllers\Api\ProjectController;
use App\Http\Controllers\Api\SiteSettingsController;
use Illuminate\Support\Facades\Route;

// Cek koneksi frontend ke backend (dipakai untuk uji CORS dari Vite).
Route::get('/ping', fn () => response()->json([
    'status' => 'ok',
    'app' => config('app.name'),
    'time' => now()->toIso8601String(),
]))->name('ping');

// API publik: hanya membaca konten yang sudah Terbit.
Route::get('/projects', [ProjectController::class, 'index'])->name('projects.index');
Route::get('/projects/{slug}', [ProjectController::class, 'show'])->name('projects.show');
Route::get('/members', [MemberController::class, 'index'])->name('members.index');
Route::get('/members/{slug}', [MemberController::class, 'show'])->name('members.show');

Route::get('/site-settings', [SiteSettingsController::class, 'show'])->name('site-settings.show');

// Autentikasi admin CMS dengan token Sanctum.
Route::prefix('admin')->name('admin.')->group(function () {
    Route::post('/login', [AuthController::class, 'login'])
        ->middleware('throttle:10,1')
        ->name('login');

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/me', [AuthController::class, 'me'])->name('me');
        Route::post('/logout', [AuthController::class, 'logout'])->name('logout');
        Route::put('/password', [AuthController::class, 'updatePassword'])->name('password');

        Route::put('/site-settings', [SiteSettingsController::class, 'update'])->name('site-settings.update');

        Route::patch('/members/reorder', [AdminMemberController::class, 'reorder'])->name('members.reorder');
        Route::apiResource('members', AdminMemberController::class);
        Route::patch('/projects/reorder', [AdminProjectController::class, 'reorder'])->name('projects.reorder');
        Route::apiResource('projects', AdminProjectController::class);
    });
});
