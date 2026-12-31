# 3's Studio: Web Portofolio Kelompok 3

Tugas besar mata kuliah Pengembangan UI Lanjut. Web portofolio tim **3's Studio** beserta portofolio detail tiap anggota, lengkap dengan dashboard admin (CMS) untuk mengelola isinya. Semua data tampil dinamis dari REST API.

| Bagian        | Teknologi                                                                 |
| ------------- | ------------------------------------------------------------------------- |
| `frontend/`   | Vue 3 + Vite, Vue Router, state lewat composable, Vitest, Playwright      |
| `backend/`    | Laravel 11 + Sanctum (token Bearer), SQLite lokal, PHPUnit                |
| `docs/`       | Panduan tim: arsitektur, panduan UI, peta tugas, pemetaan modul, testing  |

## Mulai di sini

Anggota yang baru mengambil tugas cukup membaca dokumen berikut secara berurutan:

1. [CONTRIBUTING.md](CONTRIBUTING.md): alur kerja dari issue sampai pull request, konvensi branch dan commit.
2. [docs/peta-tugas.md](docs/peta-tugas.md): status tiap epic, urutan pengerjaan, dan apa yang sudah tersedia untuk tugasmu.
3. [docs/arsitektur.md](docs/arsitektur.md): struktur kode, alur data, dan kontrak API.
4. [docs/panduan-ui.md](docs/panduan-ui.md): prototype sebagai acuan tampilan, token desain, dan komponen dasar yang wajib dipakai.
5. [docs/testing.md](docs/testing.md): cara menulis dan menjalankan unit test, functional test, dan test backend.
6. [docs/pemetaan-modul.md](docs/pemetaan-modul.md): materi Modul 0 sampai 6 diterapkan di file mana (bahan presentasi).
7. [docs/mode-presentasi.md](docs/mode-presentasi.md): panel panduan demo, penilaian, dan peta modul di dalam aplikasi.
8. [docs/presentasi/](docs/presentasi/index.html): slide per modul beserta catatan pembicara. Buka `index.html` langsung di browser, tekan `N` untuk catatan.
8. [postman/README.md](postman/README.md): dokumentasi seluruh endpoint API di Postman, cara mengimpor, dan aturan mendokumentasikan endpoint baru.

Backlog ada di [GitHub Issues](https://github.com/codebetterthanyesterday/ui-lanjut-group-3/issues) dan board [GitHub Projects](https://github.com/users/codebetterthanyesterday/projects/1).

## Menjalankan lokal

Butuh Node.js 22.18+ (atau 24.12+), PHP 8.2 sampai 8.4 dengan ekstensi `pdo_sqlite`, dan Composer 2. Jalankan backend dan frontend di dua terminal.

```sh
# Terminal 1: API Laravel
cd backend
composer install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite          # Windows: type nul > database\database.sqlite
php artisan migrate:fresh --seed        # skema + akun admin + 6 anggota + 7 proyek contoh
php artisan serve --port=8000           # http://localhost:8000/api/ping

# Terminal 2: Vue
cd frontend
npm install
cp .env.example .env                    # VITE_API_URL harus sama dengan port backend
npm run dev                             # http://localhost:5173
```

Masuk ke dashboard di `http://localhost:5173/admin/login` dengan `admin@portofolio.test` / `password` (diatur lewat `ADMIN_EMAIL` dan `ADMIN_PASSWORD` di `backend/.env`).

**Portal anggota** tersedia di `/login`. Lihat [panduan aktivasi dan penggunaan](docs/portal-anggota.md).

Untuk memperbarui instalasi yang sudah berisi data, cadangkan database lalu jalankan `php artisan migrate` dari backend. Gunakan `migrate:fresh --seed` hanya jika seluruh data lokal memang boleh dihapus dan diganti dengan data contoh.

Masalah yang sering muncul:

- **Port 8000 sudah dipakai.** Jalankan `php artisan serve --port=8001`, lalu ubah `VITE_API_URL=http://localhost:8001/api` di `frontend/.env` dan jalankan ulang `npm run dev`.
- **Muncul peringatan `Deprecated: PDO::MYSQL_ATTR_SSL_CA` di PHP 8.5.** Asalnya dari config bawaan Laravel 11 dan sudah diredam di `backend/bootstrap/app.php`. Bila masih muncul, perbarui kode dari `main`, lalu jalankan `php artisan config:clear`.
- **Halaman publik menampilkan "Gagal memuat".** Backend belum jalan, atau `VITE_API_URL` tidak sama dengan port backend.

## Tim

| Anggota   | GitHub          | Epic utama                                   |
| --------- | --------------- | -------------------------------------------- |
| Fathin    | `codebetterthanyesterday` | E1 Fondasi, Routing & Autentikasi, E8 Scrum & presentasi |
| Yudi      | `Hokaino21`     | E2 Halaman Publik & Sistem Desain            |
| Adam      | `AdamPriyatna`  | E3 Katalog & Kelola Proyek                   |
| Deopatria | `deopatriap`    | E4 Editor Proyek & Media                     |
| Junhaikal | `JunHaikal`     | E5 Profil Anggota Tim, E7 setup Playwright   |
| Rizki     | `Rizki061005`   | E6 Kontak, Kotak Pesan & Ikhtisar            |

Setiap anggota juga menulis test untuk fiturnya sendiri (epic E7) dan menyiapkan slide modulnya (epic E8). Rinciannya ada di [docs/peta-tugas.md](docs/peta-tugas.md).
