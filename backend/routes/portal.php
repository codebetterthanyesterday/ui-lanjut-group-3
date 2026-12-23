<?php

use App\Http\Controllers\Api\Admin\AuthController;
use App\Http\Controllers\Api\Admin\CategoryController;
use App\Http\Controllers\Portal\AccountController;
use App\Http\Controllers\Portal\MediaController;
use App\Http\Controllers\Portal\PortfolioController;
use App\Http\Controllers\Portal\ProfileController;
use App\Http\Controllers\Portal\TeamProjectController;
use App\Http\Middleware\PortalAccess;
use Illuminate\Support\Facades\Route;

Route::get('members/{member:slug}/cv', [PortfolioController::class, 'cv']);
Route::get('portfolio/files/{media}', [PortfolioController::class, 'file'])->name('portfolio.file');
Route::prefix('auth')->group(function () {
    Route::post('login', [AuthController::class, 'login'])->middleware('throttle:10,1,portal-login:');
    Route::post('activate', [AccountController::class, 'activate'])->middleware('throttle:5,1,portal-activate:');
    Route::post('forgot-password', [AccountController::class, 'forgot'])->middleware('throttle:5,1,portal-forgot:');
    Route::post('reset-password', [AccountController::class, 'reset'])->middleware('throttle:5,1,portal-reset:');
    Route::middleware(['auth:sanctum', PortalAccess::class])->group(function () {
        Route::get('me', [AuthController::class, 'me']);
        Route::post('logout', [AuthController::class, 'logout']);
        Route::put('password', [AuthController::class, 'updatePassword'])->middleware('throttle:10,1,portal-password:');
        Route::get('sessions', [AccountController::class, 'sessions']);
        Route::delete('sessions/{id}', [AccountController::class, 'revoke'])->whereNumber('id');
    });
});
Route::prefix('admin/members/{member}')->middleware(['auth:sanctum', PortalAccess::class.':admin'])->group(function () {
    Route::get('account', [AccountController::class, 'show']);
    Route::post('invite', [AccountController::class, 'invite'])->middleware('throttle:20,1,portal-invite:');
    Route::patch('account', [AccountController::class, 'manage']);
    Route::post('revisions/{id}/restore', [ProfileController::class, 'restore']);
});
Route::prefix('member')->middleware(['auth:sanctum', PortalAccess::class.':member'])->group(function () {
    Route::get('dashboard', [ProfileController::class, 'dashboard']);
    Route::get('profile', [ProfileController::class, 'show']);
    Route::put('profile', [ProfileController::class, 'save']);
    Route::delete('profile', [ProfileController::class, 'discard']);
    Route::post('profile/publish', [ProfileController::class, 'publish']);
    Route::get('profile/revisions', [ProfileController::class, 'history']);
    Route::post('profile/revisions/{id}/restore', [ProfileController::class, 'restoreMine']);
    Route::get('projects', [PortfolioController::class, 'projects']);
    Route::patch('projects/{id}', [PortfolioController::class, 'update']);
    Route::get('categories', [CategoryController::class, 'index']);
    Route::get('colleagues', [TeamProjectController::class, 'colleagues']);
    Route::prefix('team-projects')->controller(TeamProjectController::class)->group(function () {
        Route::get('/', 'index');
        Route::post('/', 'store')->middleware('throttle:20,1,portal-project:');
        Route::whereNumber(['id', 'member'])->prefix('{id}')->group(function () {
            Route::get('/', 'show');
            Route::put('/', 'update');
            Route::delete('/', 'destroy');
            Route::delete('changes', 'discard');
            Route::post('submission', 'submit')->middleware('throttle:20,1,portal-submit:');
            Route::delete('submission', 'cancel');
            Route::post('members', 'invite')->middleware('throttle:60,1,portal-team:');
            Route::delete('members/{member}', 'remove');
            Route::post('membership', 'respond');
            Route::delete('membership', 'leave');
            Route::put('transfer', 'transfer');
            Route::post('transfer', 'answerTransfer');
        });
    });
    Route::prefix('media')->controller(MediaController::class)->group(function () {
        Route::get('/', 'index');
        Route::post('/', 'store')->middleware('throttle:30,1,portal-upload:');
        Route::whereNumber('media')->group(function () {
            Route::get('{media}', 'show');
            Route::get('{media}/file', 'file');
            Route::patch('{media}', 'update');
            Route::post('{media}/replace', 'replace')->middleware('throttle:30,1,portal-upload:');
            Route::post('{media}/restore', 'restore');
            Route::delete('{media}', 'destroy');
        });
    });
});
