# Web Portofolio Kelompok 3

Tugas besar mata kuliah Pengembangan UI Lanjut: web portofolio tim dan portofolio detail per anggota, dengan data dinamis dari API.

## Struktur repo

| Folder      | Isi                                                     |
| ----------- | ------------------------------------------------------- |
| `frontend/` | Vue 3 + Vite (Vue Router, ESLint, Prettier, Vitest)     |
| `backend/`  | Laravel 11 + Sanctum, menyediakan REST API untuk Vue    |

## Alur kerja

1. Ambil tugas dari board Jira, buat branch sesuai nama di tiket (mis. `modul-1/router`).
2. Commit kecil dengan pesan gaya konvensional (`feat:`, `fix:`, `test:`, `docs:`, `chore:`).
3. Push branch lalu buka pull request ke `main`, minta minimal 1 reviewer.

## Menjalankan lokal

Butuh Node.js 22+, PHP 8.2+ dan Composer. Jalankan backend dan frontend di dua terminal.

```sh
# Terminal 1: API Laravel di http://localhost:8000
cd backend
composer install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite
php artisan migrate --seed
php artisan serve

# Terminal 2: Vue di http://localhost:5173
cd frontend
npm install
cp .env.example .env
npm run dev
```

Detail lain ada di `frontend/README.md` dan `backend/README.md`.
