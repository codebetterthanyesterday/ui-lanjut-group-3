# Backend (Laravel 11 + Sanctum)

REST API untuk web portofolio. Frontend Vue memanggil API ini lewat `VITE_API_URL`.

## Kebutuhan

- PHP 8.2 atau lebih baru (ekstensi `pdo_sqlite`, `mbstring`, `openssl`)
- Composer 2

## Menjalankan lokal

```sh
composer install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite        # Windows: type nul > database\database.sqlite
php artisan migrate --seed
php artisan serve                     # http://localhost:8000
```

Cek: buka `http://localhost:8000/api/ping`, hasilnya `{"status":"ok", ...}`.

## Akun admin awal

`AdminSeeder` membuat satu akun admin dari isian `.env`:

| Variabel         | Bawaan                   |
| ---------------- | ------------------------ |
| `ADMIN_EMAIL`    | `admin@portofolio.test`  |
| `ADMIN_PASSWORD` | `password`               |

Ubah nilainya di `.env` lalu jalankan `php artisan db:seed --class=AdminSeeder` untuk memperbarui.

## CORS

Origin yang diizinkan diatur di `FRONTEND_URL` (pisahkan dengan koma). Bawaannya `http://localhost:5173` dan `http://127.0.0.1:5173`, yaitu alamat `npm run dev`. Autentikasi memakai token Bearer Sanctum, jadi tidak perlu cookie atau `supports_credentials`.

## Testing

```sh
php artisan test        # feature test memakai SQLite in-memory
./vendor/bin/pint       # merapikan gaya kode
```

## Endpoint saat ini

| Metode | URL                 | Keterangan                    |
| ------ | ------------------- | ----------------------------- |
| GET    | `/api/ping` | Cek koneksi frontend–backend  |
| POST   | `/api/admin/login`  | Email + kata sandi → token Bearer (401 bila salah, 422 bila kosong) |
| GET    | `/api/admin/me`     | Data admin yang sedang masuk (butuh token) |
| POST   | `/api/admin/logout` | Cabut token yang sedang dipakai (butuh token) |
| PUT    | `/api/admin/password` | Ganti kata sandi: `current_password`, `password`, `password_confirmation` (butuh token) |

Token berlaku `SANCTUM_EXPIRATION` menit (bawaan 1440 = 1 hari). Kirim di header `Authorization: Bearer <token>`.
