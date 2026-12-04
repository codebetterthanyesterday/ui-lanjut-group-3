## Ringkasan

<!-- Apa yang berubah dan kenapa, 1–3 kalimat. -->

## Issue

<!-- Tulis nomor issue agar tertutup otomatis saat PR di-merge. Contoh: Closes #58 (E5-04 Halaman Tim) -->

Closes #

## Jenis perubahan

- [ ] Fitur baru (`feat`)
- [ ] Perbaikan bug (`fix`)
- [ ] Test (`test`)
- [ ] Dokumentasi (`docs`)
- [ ] Lainnya (`chore`, `refactor`, `style`)

## Cara menguji

<!-- Langkah untuk reviewer, mis. buka /admin/account lalu ganti kata sandi. -->

1.
2.

## Checklist

- [ ] Branch dibuat dari `main` terbaru dan namanya sesuai issue
- [ ] `npm run lint` dan `npm run test:unit` lulus (frontend)
- [ ] `php artisan test` lulus (backend, bila ada perubahan API)
- [ ] Tampilan sesuai prototype di lebar 375px dan 1280px, tema terang dan gelap (bila ada perubahan UI)
- [ ] Halaman yang memuat data menangani 4 keadaan: memuat, gagal, kosong, berhasil
- [ ] Tidak ada warna/ukuran hardcode di luar token desain
- [ ] Sudah meminta 1 reviewer

## Tangkapan layar

<!-- Wajib untuk perubahan UI. Tempel gambar sebelum/sesudah. -->
