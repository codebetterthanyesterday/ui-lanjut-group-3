<?php

/*
 * Data anggota tim untuk MemberSeeder.
 *
 * Kota, keahlian, dan pengalaman sengaja kosong sampai diisi data asli oleh tiap
 * anggota, lewat dashboard admin atau berkas ini. Bagian yang kosong tidak tampil
 * atau menampilkan keadaan kosong di halaman profil.
 *
 * Seeder menimpa isian yang sudah ada, jadi jangan dijalankan di database yang
 * datanya sudah disunting.
 *
 * role_key   : frontend | backend | uiux | fullstack | qa
 * tone       : blue | sage | lime (warna pita di Beranda dan halaman Tim)
 * skills     : [[nama, level 0-100], ...]
 * experiences: [[periode, jabatan, organisasi, deskripsi], ...]
 */

return [
    [
        'slug' => 'fathin',
        'name' => 'Fathin Abrar Athaullah',
        'role' => 'Fullstack Developer',
        'role_key' => 'fullstack',
        'tone' => 'lime',
        'city' => null,
        'is_available' => true,
        'bio' => 'Menyambungkan Vue dan Laravel, dari autentikasi sampai sistem desain.',
        'about' => 'Fathin memegang fondasi aplikasi: router, autentikasi admin, dan sistem desain. Ia juga menjaga alur kerja tim di GitHub.',
        'skills' => [],
        'socials' => ['github' => 'codebetterthanyesterday'],
        'experiences' => [],
    ],
    [
        'slug' => 'yudi',
        'name' => 'Yudi Hokiana',
        'role' => 'UI/UX Designer',
        'role_key' => 'uiux',
        'tone' => 'blue',
        'city' => null,
        'is_available' => true,
        'bio' => 'Merancang tampilan yang jelas sebelum masuk ke kode.',
        'about' => 'Yudi menyusun tampilan halaman publik dan sistem desain portofolio tim.',
        'skills' => [],
        'socials' => ['github' => 'Hokaino21'],
        'experiences' => [],
    ],
    [
        'slug' => 'adam',
        'name' => 'Adam Priyatna',
        'role' => 'Fullstack Developer',
        'role_key' => 'fullstack',
        'tone' => 'sage',
        'city' => null,
        'is_available' => true,
        'bio' => 'Mengelola katalog karya dari database sampai halaman.',
        'about' => 'Adam mengerjakan katalog proyek: skema data, API, dan halaman daftar karya.',
        'skills' => [],
        'socials' => ['github' => 'AdamPriyatna'],
        'experiences' => [],
    ],
    [
        'slug' => 'deopatria',
        'name' => 'Deopatria Paskah',
        'role' => 'Frontend Developer',
        'role_key' => 'frontend',
        'tone' => 'lime',
        'city' => null,
        'is_available' => true,
        'bio' => 'Membuat form dan editor yang nyaman dipakai.',
        'about' => 'Deopatria mengerjakan editor proyek, unggah media, dan pratinjau langsung di CMS.',
        'skills' => [],
        'socials' => ['github' => 'deopatriap'],
        'experiences' => [],
    ],
    [
        'slug' => 'junhaikal',
        'name' => 'Junhaikal Syahwana',
        'role' => 'Backend Developer',
        'role_key' => 'backend',
        'tone' => 'blue',
        'city' => null,
        'is_available' => true,
        'bio' => 'Merawat API yang rapi dan mudah dipakai frontend.',
        'about' => 'Junhaikal mengerjakan profil anggota tim, dari skema data sampai halaman profil.',
        'skills' => [],
        'socials' => ['github' => 'JunHaikal'],
        'experiences' => [],
    ],
    [
        'slug' => 'rizki',
        'name' => 'Muhammad Rizki Ramadhan',
        'role' => 'QA & DevOps',
        'role_key' => 'qa',
        'tone' => 'sage',
        'city' => null,
        'is_available' => true,
        'bio' => 'Memastikan pesan pengunjung sampai dan dibalas.',
        'about' => 'Rizki mengerjakan alur kontak, kotak pesan admin, dan ikhtisar dashboard.',
        'skills' => [],
        'socials' => ['github' => 'Rizki061005'],
        'experiences' => [],
    ],
];
