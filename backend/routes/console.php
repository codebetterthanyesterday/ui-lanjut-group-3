<?php

use App\Models\PageContent;
use App\Support\MediaFiles;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Jadwal terbit otomatis (E9-21). Di server: jalankan `php artisan schedule:run` lewat cron tiap menit.
Artisan::command('pages:publish-scheduled', function () {
    $keys = PageContent::publishDue();
    $this->info($keys === []
        ? 'Tidak ada halaman yang jatuh tempo.'
        : 'Diterbitkan: '.implode(', ', $keys));
})->purpose('Terbitkan draf halaman yang jadwal terbitnya sudah lewat');

Schedule::command('pages:publish-scheduled')->everyMinute()->withoutOverlapping();

// Tempat Sampah media. Juga dijalankan saat Tempat Sampah dibuka, supaya demo lokal jalan tanpa cron.
Artisan::command('media:purge-trash', function () {
    $this->info(MediaFiles::purgeExpired().' media lama diproses.');
})->purpose('Hapus permanen media yang sudah lebih dari 30 hari di Tempat Sampah');

Schedule::command('media:purge-trash')->daily()->withoutOverlapping();
