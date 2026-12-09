# Pemetaan Modul Praktikum

Penerapan materi Modul 0 sampai 6 bernilai 50% dari penilaian. Tabel di bawah menunjukkan di file mana setiap materi diterapkan, sebagai bahan presentasi dan sebagai pengingat saat mengerjakan tugas. Kolom "Tugas" merujuk ke kode issue di backlog. Tugas yang belum selesai ditandai *(belum)*.

Saat menyelesaikan tugas, perbarui baris yang bersangkutan (hapus tanda *(belum)* dan lengkapi nama file).

## Modul 0: Setup Vue + Vite

| Materi | Penerapan | Tugas |
| ------ | --------- | ----- |
| Proyek Vue 3 + Vite, alias `@` | `frontend/vite.config.js`, `jsconfig.json` | E1-01 |
| ESLint, Oxlint, Prettier | `frontend/eslint.config.js`, `.oxlintrc.json`, `.prettierrc.json` | E1-01 |
| Struktur folder | `components/`, `composables/`, `layouts/`, `views/public`, `views/admin` | E1-01 |
| Alur Git per tugas | branch per issue, template PR `.github/pull_request_template.md` | E8-01 |

## Modul 1: Vue Router

| Materi | Penerapan | Tugas |
| ------ | --------- | ----- |
| Rute bertingkat (nested) dengan layout | `router/routes.js`: `PublicLayout` dan `AdminLayout` dengan `children` | E1-03 |
| Lazy loading halaman | `component: () => import(...)` di `routes.js` | E1-03 |
| Parameter dinamis + `props: true` | `/team/:slug`, `/projects/:slug`, `/admin/projects/:id` | E1-03 |
| Halaman 404 (catch-all) | `/:pathMatch(.*)*` → `views/NotFoundView.vue` | E1-03 |
| Navigation guard | `router/guards.js` (`requiresAuth`, `?redirect=`) | E1-06 |
| Breadcrumb dari `meta.parent` | `composables/useBreadcrumb.js`, `components/public/PageBreadcrumb.vue`, `components/admin/AdminBreadcrumb.vue` | E1-07, E2-06 |
| Navbar dan dock dengan RouterLink aktif | `components/public/SiteHeader.vue`, `SiteDock.vue` | E2-02 |
| `scrollBehavior` dan transisi antarhalaman | `router/transition.js`, `components/PageWipe.vue` | E2-07 |
| Tab bertingkat di profil anggota | *(belum)* `/team/:slug` tab Karya / Pengalaman | E5-05 |
| Filter tersimpan di `route.query` | *(belum)* CMS daftar proyek | E3-07 |
| `onBeforeRouteLeave` | *(belum)* peringatan perubahan belum disimpan | E4-08 |

## Modul 2: Layout & Visual Hierarchy

| Materi | Penerapan | Tugas |
| ------ | --------- | ----- |
| Token jarak, tipografi, warna | `assets/tokens.css` | E2-01 |
| Hierarki tipografi (judul raksasa 900 vs 300) | `.ptitle`, `.h2`, `.thin` di `assets/base.css` | E2-01 |
| Layout publik responsif (navbar pil / app bar + dock) | `layouts/PublicLayout.vue` | E2-02 |
| Rail & Pane dashboard | `layouts/AdminLayout.vue` | E1-07 |
| Beranda: hero, pita anggota, karya unggulan | `views/public/HomeView.vue`, `components/home/*` | E2-05 |
| Halaman Tentang | `views/public/AboutView.vue` | E2-06 |
| Grid `auto-fill` | *(belum)* daftar proyek, kartu metrik Ikhtisar | E3-04, E6-07 |
| Indeks nama + pita warna | *(belum)* halaman Tim | E5-04 |
| Layout 2fr:1fr dengan panel sticky | *(belum)* pratinjau editor proyek | E4-05 |
| Rail & Pane kotak pesan | *(belum)* `views/admin/MessagesView.vue` | E6-06 |

## Modul 3: Komponen

| Materi | Penerapan | Tugas |
| ------ | --------- | ----- |
| Props + validator | `components/AppButton.vue` (`variant`, `size`, `to`, `loading`) | E2-03 |
| Emit + named slot | `components/AppModal.vue` (event `close`, slot `head` dan `footer`) | E2-03 |
| Slot berlapis untuk keadaan UI | `components/UiState.vue` (slot `loading`, `error`, `empty`, `empty-actions`) | E2-04 |
| Komponen presentasional dari data | `StatusBadge.vue`, `SkillBadge.vue`, `ProjectArt.vue`, `MemberAvatar.vue` | E2-03, E2-05 |
| `v-model` pada komponen | *(belum)* `FormField`, `ImageUploader`, `ChipInput`, `RepeaterField`, `FilterBar` | E4-01, E4-04, E5-06, E5-07, E3-07 |
| `<component :is>` | *(belum)* tab editor proyek (Info, Cerita, Galeri, Tim, SEO) | E4-03 |
| Komponen tabel dengan slot sel | *(belum)* `AdminTable` | E3-07 |

## Modul 4: State & Interaksi (composable)

| Materi | Penerapan | Tugas |
| ------ | --------- | ----- |
| Composable dengan state reaktif | `composables/useApi.js` (`data`, `loading`, `error`, `fieldErrors`) | E1-04 |
| State singleton dibagi antarkomponen | `useAuth.js`, `useToast.js`, `useProjectCount` di `useProjects.js` | E1-06, E2-03, E2-05 |
| `watch` ke localStorage | `useTheme.js` (tema tersimpan) | E2-01 |
| `computed` untuk data turunan | `useProjects.js`, `useMembers.js` | E1-04 |
| `computed` filter/urut + CRUD | *(belum)* `useProjects`, `useMembers` versi lengkap | E3-03, E5-03 |
| `watch` deep + draf otomatis | *(belum)* `useDraft` | E4-07 |
| Hitungan belum dibaca untuk badge | *(belum)* `useMessages` | E6-05 |
| Konfirmasi hapus + Urungkan | *(belum)* hapus proyek dan anggota | E3-09, E7-11 |

## Modul 5: User Flow & Interaction Flow

| Materi | Penerapan | Tugas |
| ------ | --------- | ----- |
| Alur login → kembali ke tujuan | `views/admin/LoginView.vue` + `router/guards.js` (`router.push(redirect)`) | E1-06 |
| Validasi form per kolom + error 422 | `views/admin/AccountView.vue` (ganti kata sandi) | E1-08 |
| Konfirmasi keluar lewat modal | `layouts/AdminLayout.vue` + `AppModal` | E2-03 |
| Transisi arah maju/mundur | `router/transition.js` | E2-07 |
| Form kontak berbentuk kalimat → tiket sukses | *(belum)* `views/public/ContactView.vue` | E6-02, E6-03 |
| Proyek baru → isi → pratinjau → terbitkan | *(belum)* editor proyek | E4-06 |
| Peringatan meninggalkan form | *(belum)* | E4-08 |

## Modul 6: Integrasi API

| Materi | Penerapan | Tugas |
| ------ | --------- | ----- |
| `.env` `VITE_API_URL` + satu pintu fetch | `frontend/.env.example`, `composables/useApi.js` | E1-04 |
| Empat keadaan UI | `components/UiState.vue`, dipakai di `TeamView`, `ProjectsView`, Beranda | E2-04 |
| REST API Laravel + API Resource | `backend/app/Http/Controllers/Api/*`, `app/Http/Resources/*` | E3-02, E5-02 |
| Form Request (422 berbahasa Indonesia) | `backend/app/Http/Requests/Admin/*` | E1-05, E5-02 |
| Autentikasi token Sanctum | `backend/app/Http/Controllers/Api/Admin/AuthController.php` | E1-05 |
| 404 untuk data tidak ada | `GET /api/projects/{slug}`, `/api/members/{slug}` | E3-02, E5-02 |
| POST / PATCH / DELETE dari Vue | *(belum)* CMS proyek, anggota, pesan | E3-06, E5-06, E6-04 |
| Dokumentasi & uji API dengan Postman | `postman/3s-studio-api.postman_collection.json`: semua endpoint, contoh respons 200/201/204/401/404/422, token Sanctum otomatis, script test (Newman) | E8-09 |
| Unggah berkas (FormData) | *(belum)* API media + `ImageUploader` | E4-02, E4-04 |
