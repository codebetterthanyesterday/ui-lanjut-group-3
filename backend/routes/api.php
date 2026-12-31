<?php

use App\Http\Controllers\Api\Admin\AuthController;
use App\Http\Controllers\Api\Admin\CategoryController as AdminCategoryController;
use App\Http\Controllers\Api\Admin\DashboardController;
use App\Http\Controllers\Api\Admin\MediaController as AdminMediaController;
use App\Http\Controllers\Api\Admin\MemberController as AdminMemberController;
use App\Http\Controllers\Api\Admin\MessageController as AdminMessageController;
use App\Http\Controllers\Api\Admin\PageContentController as AdminPageContentController;
use App\Http\Controllers\Api\Admin\PageRevisionController;
use App\Http\Controllers\Api\Admin\ProjectController as AdminProjectController;
use App\Http\Controllers\Api\Admin\ProjectReviewController;
use App\Http\Controllers\Api\Admin\TrashController;
use App\Http\Controllers\Api\FeatureController;
use App\Http\Controllers\Api\MemberController;
use App\Http\Controllers\Api\MessageController;
use App\Http\Controllers\Api\PageContentController;
use App\Http\Controllers\Api\ProjectController;
use App\Http\Controllers\Api\SiteSettingsController;
use App\Http\Middleware\PortalAccess;
use App\Models\PageContent;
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

// Pesan kontak & pantau tiket publik.
Route::post('/messages', [MessageController::class, 'store'])
    ->middleware('throttle:20,1')
    ->name('messages.store');
Route::get('/messages/{reference}', [MessageController::class, 'show'])
    ->where('reference', '[Mm][Ss][Gg]-[A-Za-z0-9-]+')
    ->middleware('throttle:60,1,tiket:')
    ->name('messages.show');

Route::get('/site-settings', [SiteSettingsController::class, 'show'])->name('site-settings.show');

// Sakelar fitur (mis. mode presentasi), dibaca semua halaman.
Route::get('/features', [FeatureController::class, 'show'])->name('features.show');

// Konten halaman pengunjung (CMS Tampilan): hanya versi Terbit.
Route::get('/pages/{key}', [PageContentController::class, 'show'])
    ->whereIn('key', PageContent::KEYS)
    ->name('pages.show');

// Autentikasi admin CMS dengan token Sanctum.
Route::prefix('admin')->name('admin.')->group(function () {
    Route::post('/login', [AuthController::class, 'login'])
        ->middleware('throttle:10,1')
        ->name('login');

    Route::middleware(['auth:sanctum', PortalAccess::class.':admin'])->group(function () {
        Route::get('/me', [AuthController::class, 'me'])->name('me');
        Route::post('/logout', [AuthController::class, 'logout'])->name('logout');
        Route::put('/password', [AuthController::class, 'updatePassword'])->name('password');
        Route::put('/profile', [AuthController::class, 'updateProfile'])->name('profile');

        Route::put('/site-settings', [SiteSettingsController::class, 'update'])->name('site-settings.update');
        Route::put('/features', [FeatureController::class, 'update'])->name('features.update');

        // CMS Tampilan: draf, terbitkan, jadwalkan, buang draf per halaman.
        Route::get('/pages', [AdminPageContentController::class, 'index'])->name('pages.index');
        Route::prefix('pages/{key}')->whereIn('key', PageContent::KEYS)->name('pages.')->group(function () {
            Route::get('/', [AdminPageContentController::class, 'show'])->name('show');
            Route::put('/', [AdminPageContentController::class, 'update'])->name('update');
            Route::post('/publish', [AdminPageContentController::class, 'publish'])->name('publish');
            Route::delete('/draft', [AdminPageContentController::class, 'discardDraft'])->name('draft.destroy');
            Route::post('/schedule', [AdminPageContentController::class, 'schedule'])->name('schedule');
            Route::delete('/schedule', [AdminPageContentController::class, 'cancelSchedule'])->name('schedule.destroy');
            Route::get('/revisions', [PageRevisionController::class, 'index'])->name('revisions.index');
            Route::post('/revisions/{revision}/restore', [PageRevisionController::class, 'restore'])
                ->whereNumber('revision')
                ->name('revisions.restore');
        });

        Route::patch('/members/reorder', [AdminMemberController::class, 'reorder'])->name('members.reorder');
        Route::apiResource('members', AdminMemberController::class);
        // Kategori proyek beserta ikon (E10-07).
        Route::apiResource('categories', AdminCategoryController::class)->except('show')
            ->where(['category' => '[0-9]+']);
        Route::patch('/projects/reorder', [AdminProjectController::class, 'reorder'])->name('projects.reorder');
        Route::apiResource('projects', AdminProjectController::class);
        Route::get('/project-reviews', [ProjectReviewController::class, 'index'])->name('project-reviews.index');
        Route::post('/projects/{project}/review', [ProjectReviewController::class, 'decide'])
            ->whereNumber('project')
            ->name('projects.review');
        Route::prefix('media/{media}')->whereNumber('media')->name('media.')->group(function (): void {
            Route::get('/file', [AdminMediaController::class, 'file'])->name('file');
            Route::post('/replace', [AdminMediaController::class, 'replace'])->middleware('throttle:60,1,admin-upload:')->name('replace');
            Route::post('/restore', [AdminMediaController::class, 'restore'])->name('restore');
        });
        Route::apiResource('media', AdminMediaController::class)
            ->parameters(['media' => 'media'])
            ->whereNumber('media')
            ->middlewareFor('store', 'throttle:60,1,admin-upload:');

        // Ikhtisar dashboard, kotak pesan admin, dan tempat sampah (E6).
        Route::get('/dashboard', [DashboardController::class, 'show'])->name('dashboard');
        Route::get('/messages', [AdminMessageController::class, 'index'])->name('messages.index');
        Route::get('/messages/{message}', [AdminMessageController::class, 'show'])
            ->whereNumber('message')
            ->name('messages.show');
        Route::post('/messages/{message}/reply', [AdminMessageController::class, 'reply'])
            ->whereNumber('message')
            ->name('messages.reply');
        Route::patch('/messages/{message}/status', [AdminMessageController::class, 'updateStatus'])
            ->whereNumber('message')
            ->name('messages.status');
        Route::delete('/messages/{message}', [AdminMessageController::class, 'destroy'])
            ->whereNumber('message')
            ->name('messages.destroy');

        Route::get('/trash', [TrashController::class, 'index'])->name('trash.index');
        Route::post('/trash/{type}/{id}/restore', [TrashController::class, 'restore'])
            ->whereIn('type', ['project', 'member', 'message', 'media'])
            ->whereNumber('id')
            ->name('trash.restore');
        Route::delete('/trash/{type}/{id}', [TrashController::class, 'destroy'])
            ->whereIn('type', ['project', 'member', 'message', 'media'])
            ->whereNumber('id')
            ->name('trash.destroy');
    });
});

require __DIR__.'/portal.php';
