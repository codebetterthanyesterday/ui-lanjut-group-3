<?php

/*
 * Data proyek untuk ProjectSeeder. Hanya karya nyata tim; proyek lain ditambahkan
 * lewat dashboard admin atau berkas ini.
 *
 * status  : draft | published | archived
 * members : [slug anggota => kontribusi]
 */

return [
    [
        'slug' => 'portofolio-3s-studio',
        'title' => "Web Portofolio 3's Studio",
        'category' => 'Web App',
        'year' => 2026,
        'status' => 'published',
        'is_featured' => true,
        'tone' => 'lime',
        'client' => 'Tugas besar Pengembangan UI Lanjut',
        'summary' => 'Web portofolio tim dan anggota dengan data dinamis dari API.',
        'body' => "Web yang sedang kamu buka ini adalah tugas besar mata kuliah Pengembangan UI Lanjut. Tim kami membangun halaman publik, dashboard admin, dan portal anggota dengan Vue, lalu menghubungkannya ke REST API Laravel.\n\nIsi halaman, profil anggota, dan daftar karya dikelola dari dashboard. Pengunjung juga bisa mengirim pesan dan memantau balasannya lewat nomor referensi.",
        'highlights' => [
            'Isi halaman diubah dari dashboard dengan pratinjau langsung',
            'Form kontak dengan tiket dan status balasan',
            'Tampilan menyesuaikan HP dan desktop, tema terang dan gelap',
            'Diuji dengan PHPUnit, Vitest, dan Playwright',
        ],
        'stack' => ['Vue 3', 'Vue Router', 'Vite', 'Laravel', 'Sanctum', 'SQLite', 'Vitest', 'Playwright'],
        'members' => [
            'fathin' => 'Fondasi aplikasi dan sistem desain',
            'yudi' => 'Halaman publik',
            'adam' => 'Katalog proyek',
            'deopatria' => 'Editor proyek dan media',
            'junhaikal' => 'Profil anggota',
            'rizki' => 'Kontak, pesan, dan dashboard',
        ],
    ],
];
