<?php

use Illuminate\Support\Facades\Route;

// Cek koneksi frontend ke backend (dipakai untuk uji CORS dari Vite).
Route::get('/ping', fn () => response()->json([
    'status' => 'ok',
    'app' => config('app.name'),
    'time' => now()->toIso8601String(),
]))->name('ping');
