# Panduan Kontribusi

Dokumen ini menjelaskan cara tim bekerja di repo ini, dari mengambil tugas sampai pull request di-merge. Baca juga [docs/peta-tugas.md](docs/peta-tugas.md) untuk melihat tugas mana yang sudah bisa dikerjakan.

## Dua acuan: prototype dan backlog

- **Prototype menentukan tampilan.** File [docs/prototype/portofolio-prototype.html](docs/prototype/portofolio-prototype.html) adalah desain final. Hasil di aplikasi harus terlihat sama: susunan, ukuran, warna, animasi, versi HP dan desktop. Cara membacanya ada di [docs/panduan-ui.md](docs/panduan-ui.md).
- **Backlog menentukan fitur.** Deskripsi dan "Kriteria selesai" di setiap issue adalah daftar yang dinilai. Fitur yang ada di backlog tetapi tidak ada di prototype tetap dibuat, dengan gaya visual prototype. Fitur yang ada di prototype tetapi tidak disebut di backlog juga tetap dibuat.

Jika keduanya bertentangan, atau ada bagian yang tidak bisa dibuat persis, tulis alasannya di deskripsi pull request.

## Alur kerja satu tugas

1. **Pilih issue** milikmu di board (label `anggota: Nama`). Cek bagian "Tergantung pada" di [docs/peta-tugas.md](docs/peta-tugas.md) supaya tidak menunggu pekerjaan orang lain.
2. **Tandai sedang dikerjakan.** Tambahkan label `status: in progress` di issue, lalu pindahkan kartunya ke **In progress** di board.
3. **Buat branch dari `main` terbaru** dengan nama yang tertulis di issue (baris **Branch**).

   ```sh
   git switch main
   git pull
   git switch -c modul-2/halaman-tim
   ```

4. **Kerjakan dalam commit kecil** (lihat format di bawah). Jalankan test dan lint sebelum push.
5. **Push dan buka pull request ke `main`.** Isi template PR, tulis `Closes #58` (nomor issue) agar issue tertutup otomatis saat PR di-merge, lalu minta review dari **Reviewer PR** yang tertulis di issue. Ganti label issue menjadi `status: in review`.
6. **Perbaiki masukan reviewer** dengan commit baru di branch yang sama.
7. **Merge** setelah disetujui. Issue tertutup otomatis dan kartu pindah ke **Done**. Rekap spreadsheet backlog diperbarui oleh Scrum Master (Fathin) dari status issue.

Satu issue = satu branch = satu pull request. Jika tugasmu butuh kode dari pull request lain yang belum di-merge, buat branch dari branch tersebut dan tulis "Bergantung pada #nomor-PR" di deskripsi pull request. PR itu di-merge setelah PR yang menjadi dasarnya.

## Format commit

Pakai gaya Conventional Commits: `tipe(lingkup): ringkasan singkat`.

| Tipe       | Dipakai untuk                                  |
| ---------- | ---------------------------------------------- |
| `feat`     | Fitur atau halaman baru                        |
| `fix`      | Perbaikan bug                                  |
| `test`     | Menambah atau memperbaiki test                 |
| `docs`     | Dokumentasi                                    |
| `style`    | Tampilan atau format kode tanpa mengubah logika |
| `refactor` | Merapikan kode tanpa mengubah perilaku         |
| `chore`    | Konfigurasi, dependensi, skrip                 |

Contoh: `feat(team): indeks nama dengan preview kursor`, `fix(api): slug duplikat saat judul sama`, `test(members): unit test useMembers`.

Ringkasan ditulis dalam bentuk perintah, tanpa titik di akhir, maksimal sekitar 70 karakter. Tambahkan isi commit bila perlu menjelaskan alasan.

## Pembagian file agar tidak bentrok

Beberapa file disentuh banyak orang. Agar konflik merge kecil:

- **`frontend/src/router/routes.js`**: rute untuk semua halaman sudah ada. Jika perlu rute baru (mis. `/contact/:slug` atau `/messages`), tambahkan di dekat rute yang berhubungan dan jangan mengubah urutan rute lain.
- **`frontend/src/assets/tokens.css`**: hanya tambahkan token baru, jangan mengganti nilai yang sudah dipakai. Sebutkan token baru di deskripsi pull request.
- **`frontend/src/composables/useApi.js`, `useAuth.js`, `router/guards.js`**: fondasi bersama. Ubah hanya bila benar-benar perlu, dan beri tahu tim di pull request.
- **`backend/routes/api.php`**: tambahkan rute di grup yang sesuai (publik di atas, admin di dalam `auth:sanctum`). Setiap rute baru atau yang berubah wajib didokumentasikan di koleksi Postman `postman/` dalam pull request yang sama (lihat [postman/README.md](postman/README.md)).
- **`backend/database/seeders/data/*.php`**: tiap anggota mengisi data dirinya sendiri di `members.php`.

Tarik `main` ke branch-mu secara rutin (`git pull origin main`) supaya konflik tidak menumpuk.

## Definisi selesai

Sebuah tugas dianggap selesai bila:

- Semua poin "Kriteria selesai" di issue terpenuhi.
- Tampilan sama dengan prototype di lebar 375px dan 1280px, pada tema terang dan gelap.
- Halaman yang mengambil data menangani 4 keadaan UI: memuat, gagal (dengan tombol Coba lagi), kosong, dan berhasil.
- Warna, jarak, radius, dan durasi animasi memakai token dari `tokens.css`. Ukuran kecil khas prototype boleh ditulis dalam px.
- Komponen dasar yang sudah ada dipakai ulang, tidak dibuat ulang (lihat [docs/panduan-ui.md](docs/panduan-ui.md)).
- `npm run lint`, `npm run test:unit`, dan `npm run test:e2e` lulus di `frontend/`. Jika backend berubah, `php artisan test` juga lulus.
- Jika API berubah, koleksi Postman di `postman/` sudah diperbarui (deskripsi, contoh respons sukses dan galat, script test) dan `npx newman run` lulus.
- Fitur baru disertai test (unit, E2E, atau feature test backend) sesuai issue E7 milikmu.

## Review pull request

Reviewer membuka branch secara lokal, menjalankan langkah "Cara menguji" di deskripsi pull request, lalu memeriksa:

- Kesesuaian dengan prototype dan kriteria issue.
- Tidak ada warna atau ukuran hardcode yang seharusnya memakai token.
- Teks antarmuka berbahasa Indonesia dan konsisten dengan halaman lain.
- Test baru lulus dan menguji perilaku yang benar.

Tulis masukan sebagai komentar di baris kode yang bersangkutan. Setujui (Approve) bila sudah sesuai.

## Data contoh

`php artisan migrate:fresh --seed` mengisi database dari `backend/database/seeders/data/members.php` dan `projects.php`. Nama anggota sudah asli, tetapi peran, bio, skill, kota, dan pengalaman masih isian sementara. Setiap anggota diharapkan mengganti datanya sendiri di `members.php` lewat pull request kecil (`chore(seed): data profil Nama`).
