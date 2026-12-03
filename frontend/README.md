# Frontend (Vue 3 + Vite)

## Menjalankan lokal

```sh
npm install
cp .env.example .env   # atur VITE_API_URL bila port backend berbeda
npm run dev            # http://localhost:5173
```

## Skrip

| Perintah            | Fungsi                               |
| ------------------- | ------------------------------------ |
| `npm run dev`       | Server pengembangan dengan hot reload |
| `npm run build`     | Build produksi ke `dist/`            |
| `npm run test:unit` | Unit test Vitest                     |
| `npm run test:e2e`  | Functional test Playwright (`e2e/`)  |
| `npm run lint`      | Oxlint + ESLint                      |
| `npm run format`    | Prettier untuk folder `src/`         |

## Struktur `src/`

```
src/
├── assets/        gambar dan CSS global
├── components/    komponen yang dipakai ulang
├── composables/   logika bersama (useApi, useProjects, ...)
├── layouts/       kerangka halaman publik dan admin
├── router/        definisi rute
└── views/
    ├── public/    halaman pengunjung
    └── admin/     halaman dashboard CMS
```

Unit test diletakkan di folder `__tests__/` di samping file yang diuji.

## Functional test (Playwright)

```sh
npx playwright install chromium   # sekali saja, mengunduh browser
npm run test:e2e                  # menyalakan Vite otomatis di port 4173
npx playwright show-report        # laporan HTML hasil terakhir
```

API Laravel ditiru dengan `page.route` di `e2e/support/mock-api.js`, jadi backend tidak perlu dijalankan. Tiap test berjalan di dua ukuran layar: `desktop` (1280px) dan `mobile` (Pixel 7).
