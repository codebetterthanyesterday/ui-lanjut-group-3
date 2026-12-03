<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

// PHP 8.5: config bawaan Laravel 11 (vendor/laravel/framework/config/database.php) masih memakai
// PDO::MYSQL_ATTR_SSL_CA yang deprecated. File itu dimuat sebelum HandleExceptions aktif, sehingga
// warning-nya tercetak mentah ke output dan merusak respons JSON API. E_DEPRECATED disembunyikan
// hanya sampai HandleExceptions memanggil error_reporting(-1). Hapus baris ini setelah upgrade ke Laravel 12.
error_reporting(error_reporting() & ~E_DEPRECATED);

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        //
    })
    ->withExceptions(function (Exceptions $exceptions) {
        // Semua error di bawah /api dikembalikan sebagai JSON agar mudah dipetakan oleh useApi di Vue.
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson()
        );
    })->create();
