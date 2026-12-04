<?php

/*
 * Data anggota tim untuk MemberSeeder.
 *
 * SEMENTARA: nama sesuai anggota kelompok, tetapi peran, bio, skill, kota,
 * dan pengalaman masih isian sementara. Ganti dengan data asli tiap anggota,
 * lalu jalankan: php artisan db:seed --class=MemberSeeder
 *
 * role_key: frontend | backend | uiux | fullstack | qa
 * tone    : blue | sage | lime (warna pita di Beranda dan halaman Tim)
 * skills  : level 0-100
 */

return [
    [
        'slug' => 'fathin',
        'name' => 'Fathin Abrar Athaullah',
        'role' => 'Fullstack Developer',
        'role_key' => 'fullstack',
        'tone' => 'lime',
        'city' => 'Bandung',
        'is_available' => true,
        'bio' => 'Menyambungkan Vue dan Laravel, dari autentikasi sampai sistem desain.',
        'about' => 'Fathin memegang fondasi aplikasi: router, autentikasi admin, dan sistem desain. Ia juga menjaga alur kerja tim di GitHub.',
        'skills' => [['Vue.js', 88], ['Laravel', 82], ['Design System', 80], ['Git', 86]],
        'socials' => ['github' => 'codebetterthanyesterday'],
        'experiences' => [
            ['2026', 'Fullstack Developer', "3's Studio", 'Membangun fondasi web portofolio tim: router, autentikasi, dan token desain.'],
        ],
    ],
    [
        'slug' => 'yudi',
        'name' => 'Yudi',
        'role' => 'UI/UX Designer',
        'role_key' => 'uiux',
        'tone' => 'blue',
        'city' => 'Bandung',
        'is_available' => true,
        'bio' => 'Merancang tampilan yang jelas sebelum masuk ke kode.',
        'about' => 'Yudi menyusun tampilan halaman publik dan sistem desain portofolio tim.',
        'skills' => [['Figma', 85], ['Design System', 80], ['CSS', 75]],
        'socials' => ['github' => 'Hokaino21'],
        'experiences' => [
            ['2026', 'UI/UX Designer', "3's Studio", 'Merancang halaman publik dan sistem desain.'],
        ],
    ],
    [
        'slug' => 'adam',
        'name' => 'Adam',
        'role' => 'Fullstack Developer',
        'role_key' => 'fullstack',
        'tone' => 'sage',
        'city' => 'Bandung',
        'is_available' => true,
        'bio' => 'Mengelola katalog karya dari database sampai halaman.',
        'about' => 'Adam mengerjakan katalog proyek: skema data, API, dan halaman daftar karya.',
        'skills' => [['Laravel', 78], ['Vue.js', 75], ['MySQL', 72]],
        'socials' => [],
        'experiences' => [
            ['2026', 'Fullstack Developer', "3's Studio", 'Membangun katalog dan pengelolaan proyek.'],
        ],
    ],
    [
        'slug' => 'deopatria',
        'name' => 'Deopatria',
        'role' => 'Frontend Developer',
        'role_key' => 'frontend',
        'tone' => 'lime',
        'city' => 'Bandung',
        'is_available' => false,
        'bio' => 'Membuat form dan editor yang nyaman dipakai.',
        'about' => 'Deopatria mengerjakan editor proyek, unggah media, dan pratinjau langsung di CMS.',
        'skills' => [['Vue.js', 78], ['JavaScript', 76], ['CSS', 74]],
        'socials' => [],
        'experiences' => [
            ['2026', 'Frontend Developer', "3's Studio", 'Membangun editor proyek dan unggah media.'],
        ],
    ],
    [
        'slug' => 'junhaikal',
        'name' => 'Junhaikal',
        'role' => 'Backend Developer',
        'role_key' => 'backend',
        'tone' => 'blue',
        'city' => 'Bandung',
        'is_available' => true,
        'bio' => 'Merawat API yang rapi dan mudah dipakai frontend.',
        'about' => 'Junhaikal mengerjakan profil anggota tim, dari skema data sampai halaman profil.',
        'skills' => [['Laravel', 78], ['REST API', 76], ['Playwright', 70]],
        'socials' => [],
        'experiences' => [
            ['2026', 'Backend Developer', "3's Studio", 'Membangun API dan halaman profil anggota.'],
        ],
    ],
    [
        'slug' => 'rizki',
        'name' => 'Rizki',
        'role' => 'QA & DevOps',
        'role_key' => 'qa',
        'tone' => 'sage',
        'city' => 'Bandung',
        'is_available' => true,
        'bio' => 'Memastikan pesan pengunjung sampai dan dibalas.',
        'about' => 'Rizki mengerjakan alur kontak, kotak pesan admin, dan ikhtisar dashboard.',
        'skills' => [['Laravel', 74], ['Vue.js', 72], ['Testing', 76]],
        'socials' => [],
        'experiences' => [
            ['2026', 'QA & DevOps', "3's Studio", 'Membangun alur kontak dan kotak pesan.'],
        ],
    ],
];
