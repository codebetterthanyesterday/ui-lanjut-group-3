<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Bootstrap\LoadConfiguration;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

$app = Application::configure(basePath: dirname(__DIR__))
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

// PHP 8.5: config bawaan Laravel 11 (vendor/laravel/framework/config/database.php) masih memakai
// PDO::MYSQL_ATTR_SSL_CA yang deprecated. Peringatannya merusak respons JSON API dan menandai semua
// test sebagai DEPR. Hanya peringatan itu yang diredam, dan hanya selama config dimuat.
// Hapus blok ini setelah upgrade ke Laravel 12.
$app->beforeBootstrapping(LoadConfiguration::class, function () {
    set_error_handler(
        fn (int $level, string $message, string $file) => str_contains($message, 'PDO::MYSQL_ATTR_SSL_CA')
            && str_ends_with(str_replace('\\', '/', $file), 'laravel/framework/config/database.php'),
        E_DEPRECATED
    );
});
$app->afterBootstrapping(LoadConfiguration::class, fn () => restore_error_handler());

return $app;
