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
