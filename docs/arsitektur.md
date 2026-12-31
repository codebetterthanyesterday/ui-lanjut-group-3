# Arsitektur Aplikasi

Aplikasi terdiri dari dua bagian yang berjalan terpisah:

```
Browser ──▶ Vue 3 (frontend/, port 5173) ──fetch JSON──▶ Laravel 11 (backend/, port 8000) ──▶ SQLite
                │                                              │
                ├─ halaman publik (tanpa login)                ├─ /api/*        publik, hanya konten Terbit
                └─ dashboard admin /admin (token Sanctum)       └─ /api/admin/*  wajib token Bearer
```

## Frontend (`frontend/src/`)

```
src/
├── assets/          tokens.css (token desain), base.css (reset & gaya dasar)
├── components/      komponen dasar yang dipakai ulang (AppButton, AppModal, UiState, ...)
│   ├── public/      kerangka situs publik: SiteHeader, SiteDock, SiteFooter, PageBreadcrumb
│   ├── admin/       komponen khusus dashboard
│   └── home/        bagian-bagian halaman Beranda
├── composables/     state & logika bersama (useApi, useAuth, useProjects, useMembers, ...)
├── config/          teks statis situs: site.js (nama, email), home.js, about.js
├── layouts/         PublicLayout (header + dock + footer) dan AdminLayout (rail & pane)
├── router/          routes.js, guards.js (proteksi login), transition.js (tirai & scroll)
└── views/
    ├── public/      halaman pengunjung
    └── admin/       halaman dashboard CMS
```

Unit test diletakkan di folder `__tests__/` di samping file yang diuji. Functional test ada di `frontend/e2e/`.

### Routing

Semua rute ada di `router/routes.js`, termasuk rute untuk halaman yang belum selesai (isinya masih kerangka). Ada tiga kelompok:

| Kelompok | Layout       | Rute                                                                 |
| -------- | ------------ | -------------------------------------------------------------------- |
| Publik   | PublicLayout | `/`, `/about`, `/team`, `/team/:slug`, `/projects`, `/projects/:slug`, `/contact` |
| Login    | tanpa layout | `/admin/login`                                                       |
| Admin    | AdminLayout  | `/admin`, `/admin/projects`, `/admin/projects/new`, `/admin/projects/:id`, `/admin/members`, `/admin/members/new`, `/admin/members/:id`, `/admin/messages`, `/admin/media`, `/admin/account` |

Rute yang masih perlu ditambahkan oleh pemilik tugasnya: `/contact/:slug` (E6-03), halaman tiket sukses (E6-03), `/messages` (E6-09), dan tab bertingkat di `/team/:slug` (E5-05).

Arti `meta` pada rute:

| Meta            | Fungsi                                                                 |
| --------------- | ---------------------------------------------------------------------- |
| `title`         | Judul tab browser dan label breadcrumb                                 |
| `parent`        | Nama rute induk untuk breadcrumb (mis. detail proyek → `projects`)     |
| `requiresAuth`  | Wajib login; dicek di `router/guards.js`                               |
| `depth`, `tab`  | Menentukan arah tirai warna saat pindah halaman (maju atau mundur)     |
| `wipe`          | Warna (`tone`: blue, sage, lime) dan judul tirai                       |

Halaman detail bisa mengganti label breadcrumb dengan nama data, mis. `setBreadcrumbLabel(member.name)` dari `composables/useBreadcrumb.js`.

### State dan alur data

Proyek ini mengikuti Modul 4: **state disimpan di composable, bukan Pinia.** Pola yang dipakai:

```
view (.vue) ──memanggil──▶ composable (useProjects) ──memanggil──▶ useApi / apiFetch ──▶ Laravel
     ▲                              │
     └──── ref / computed reaktif ──┘   (projects, loading, loaded, error)
```

- **`useApi()`** (`composables/useApi.js`) adalah satu-satunya pintu ke backend. Setiap panggilan `useApi()` punya state sendiri: `data`, `loading`, `error`, `fieldErrors`, dan fungsi `get`, `post`, `put`, `patch`, `del`. Token Sanctum otomatis dikirim di header. Respons 401 menghapus token dan mengarahkan ke login. Respons 422 diubah menjadi `fieldErrors` berbentuk `{ kolom: 'pesan' }` sehingga bisa langsung ditampilkan di bawah tiap kolom form.
- **`apiFetch(path, options)`** adalah versi tanpa state reaktif. Dipakai bila hanya butuh hasilnya, mis. menghitung jumlah karya.
- **Composable fitur** (`useProjects`, `useMembers`, nanti `useMessages`, `useDraft`) membungkus `useApi` dan menyediakan data siap pakai beserta `computed` (filter, urutan, hitungan). Jika state perlu dibagi ke banyak komponen (mis. jumlah pesan belum dibaca di rail admin), simpan `ref` di luar fungsi composable agar menjadi singleton. Contohnya `useToast.js` dan `useProjectCount` di `useProjects.js`.
- **`useAuth()`** menyimpan admin yang sedang login, `login()`, `logout()`, dan `fetchMe()`.

Kunci localStorage yang sudah dipakai: `portofolio.token`, `portofolio.token_expires_at`, `portofolio.theme`. Pakai awalan `portofolio.` untuk kunci baru (mis. `portofolio.draft.project.12`, `portofolio.messages`).

### Komposisi halaman

Contoh halaman publik yang mengambil data dari API:

```vue
<script setup>
import { onMounted } from 'vue'
import UiState from '@/components/UiState.vue'
import { useMembers } from '@/composables/useMembers'

const { members, loading, loaded, error, fetchMembers } = useMembers()
onMounted(fetchMembers)
</script>

<template>
  <section class="page wrap">
    <UiState
      :loading="loading || (!loaded && !error)"
      :error="error"
      :empty="members.length === 0"
      error-title="Gagal memuat anggota"
      empty-title="Belum ada anggota"
      @retry="fetchMembers"
    >
      <!-- tampilan saat data berhasil dimuat -->
    </UiState>
  </section>
</template>
```

`views/public/TeamView.vue` dan `ProjectsView.vue` sudah memakai pola ini dengan tampilan daftar sementara. Pemilik tugas mengganti isi slot default dengan desain dari prototype.

## Backend (`backend/`)

```
app/
├── Http/Controllers/Api/          controller publik (ProjectController, MemberController)
├── Http/Controllers/Api/Admin/    controller dashboard (AuthController, MemberController)
├── Http/Requests/Admin/           Form Request: validasi + pesan error bahasa Indonesia
├── Http/Resources/                bentuk JSON yang dikirim ke frontend
└── Models/                        Member, MemberExperience, Project, Category, User
    └── Concerns/HasSlug.php       slug unik otomatis dari name/title
database/
├── migrations/                    skema tabel
└── seeders/                       AdminSeeder, MemberSeeder, ProjectSeeder
    └── data/                      members.php, projects.php (isi data contoh)
routes/api.php                     semua endpoint
tests/Feature/                     feature test per endpoint
```

Pola yang dipakai untuk endpoint baru:

1. Migrasi + model (pakai `HasSlug` dan `SoftDeletes` bila datanya punya slug atau bisa dipulihkan).
2. Form Request untuk validasi (pesan bahasa Indonesia, contoh di `Http/Requests/Admin/MemberRequest.php`).
3. API Resource untuk bentuk JSON. Nama kolom boolean di database `is_*`, di JSON tanpa awalan (`is_available` → `available`, `is_featured` → `featured`).
4. Controller tipis: validasi lewat Form Request, kembalikan Resource. Status 201 saat membuat, 204 saat menghapus, 404 untuk data yang tidak ada atau belum Terbit.
5. Rute di `routes/api.php`: publik di atas, admin di grup `auth:sanctum`.
6. Feature test di `tests/Feature/` (minimal: sukses, 401 tanpa token, 422 data salah).

### Skema data saat ini

- **members**: `slug`, `name`, `role`, `role_key` (frontend, backend, uiux, fullstack, qa), `bio`, `about`, `city`, `email`, `tone` (blue, sage, lime), `is_available`, `sort_order`, `skills` (JSON `[{name, level}]`), `socials` (JSON `{github, linkedin, instagram, website}`), `photo_media_id`, soft delete.
- **member_experiences**: `member_id`, `period`, `title`, `org`, `description`, `sort_order`.
- **categories**: `name`, `slug`.
- **projects**: `slug`, `title`, `summary`, `body`, `category_id`, `year`, `client`, `tone`, `status` (draft, published, archived), `is_featured`, `sort_order`, `highlights` (JSON), `stack` (JSON), `seo_title`, `seo_description`, `cover_media_id`, `published_at` (terisi otomatis saat pertama kali Terbit), soft delete.
- **features**: `key` (mis. `presentation`), `enabled`, `updated_by`. Fitur tanpa baris memakai bawaan di `Feature::DEFAULTS`.
- **project_member**: pivot `project_id`, `member_id`, `contribution`, `sort_order`.

`photo_media_id` dan `cover_media_id` belum memakai foreign key. Keduanya disambungkan ke tabel `media` di tugas E4-02.

### Endpoint yang sudah tersedia

Dokumentasi lengkap setiap endpoint (body, contoh respons sukses dan galat, token) ada di koleksi Postman [postman/](../postman/README.md). Tabel di bawah hanya ringkasan.

| Metode | URL                          | Keterangan |
| ------ | ---------------------------- | ---------- |
| GET    | `/api/ping`                  | Cek koneksi |
| GET    | `/api/projects`              | Proyek Terbit. Query `?category=` (slug atau nama), `?featured=1`. Respons `{ data: [...], meta: { total } }` |
| GET    | `/api/projects/{slug}`       | Detail proyek Terbit beserta `members`, `seo_title`, dan `seo_description`. Draf atau arsip → 404 |
| GET    | `/api/members`               | Anggota beserta `project_count` (proyek Terbit) |
| GET    | `/api/members/{slug}`        | Detail anggota beserta `experiences` dan `projects` Terbit |
| POST   | `/api/messages`              | Kirim pesan kontak. Balasannya berisi nomor tiket acak, mis. `MSG-26-K7P2QX` |
| GET    | `/api/messages/{reference}`  | Status dan balasan tiket tanpa login, jadi tanpa nama, email, dan nomor HP pengirim |
| GET    | `/api/features`              | Sakelar fitur, mis. `{ presentation: false }` |
| PUT    | `/api/admin/features`        | Ubah sakelar fitur dari halaman Pengaturan |
| POST   | `/api/admin/login`           | `{ email, password }` → `{ token, expires_at, user }` |
| GET    | `/api/admin/me`              | Admin yang sedang login |
| POST   | `/api/admin/logout`          | Mencabut token |
| PUT    | `/api/admin/password`        | `current_password`, `password`, `password_confirmation` |
| GET    | `/api/admin/members`         | Semua anggota (termasuk proyek draf/arsip miliknya) |
| POST   | `/api/admin/members`         | Tambah anggota beserta `skills`, `socials`, `experiences` |
| GET    | `/api/admin/members/{id}`    | Detail untuk editor |
| PUT/PATCH | `/api/admin/members/{id}` | Ubah anggota (PATCH boleh sebagian kolom) |
| DELETE | `/api/admin/members/{id}`    | Hapus (soft delete) → 204 |

Endpoint yang masih harus dibuat tercantum di [peta-tugas.md](peta-tugas.md): admin proyek (E3-06, E3-08), media (E4-02), pesan dan dashboard (E6-01, E6-04, E6-09).

### Bentuk JSON

Anggota (`MemberResource`):

```json
{
  "id": 1, "slug": "fathin", "name": "Fathin Abrar Athaullah",
  "role": "Fullstack Developer", "role_key": "fullstack",
  "bio": "...", "about": "...", "city": "Bandung", "email": null,
  "tone": "lime", "available": true, "sort_order": 1,
  "skills": [{ "name": "Vue.js", "level": 88 }],
  "socials": { "github": "codebetterthanyesterday" },
  "photo_media_id": null,
  "project_count": 3,
  "experiences": [{ "id": 1, "period": "2026", "title": "...", "org": "...", "description": "..." }],
  "projects": [{ "slug": "...", "title": "...", "category": "Web App", "year": 2026, "tone": "sage", "contribution": "..." }]
}
```

Proyek (`ProjectResource`):

```json
{
  "id": 1, "slug": "...", "title": "...", "summary": "...", "body": "...",
  "category": "Web App", "category_slug": "web-app", "year": 2026, "client": "...",
  "tone": "sage", "featured": true, "highlights": ["..."], "stack": ["Vue", "Laravel"],
  "published_at": "2026-12-03T10:00:00+07:00",
  "members": [{ "slug": "fathin", "name": "...", "role": "...", "tone": "lime", "contribution": "..." }]
}
```

`project_count`, `experiences`, `projects`, dan `members` hanya muncul di endpoint yang memuatnya (detail).

### Isian Markdown dan HTML aman

`body` proyek, `about` anggota, dan `description` pengalaman disimpan sebagai Markdown. Respons detail juga membawa `body_html`, `about_html`, dan `description_html` hasil `App\Support\RichText`, dan hanya kolom itu yang boleh dipasang lewat `v-html`. HTML mentah di-escape, gambar dibuang, dan tautan dibatasi ke http, https, mailto, serta alamat di situs sendiri. Kolom HTML tidak ada di daftar, tidak pernah disimpan ke draf atau riwayat, dan diabaikan bila ikut dikirim saat menyimpan.

Di frontend, `RichTextEditor` membaca dan menulis Markdown, sedangkan `RichText` menampilkan kolom HTML dengan teks polos sebagai cadangan. Tiptap hanya dimuat saat editor dibuka. Manifesto di halaman Tentang bukan Markdown: isinya teks polos dengan penanda `_kata_` untuk huruf tipis, dibaca dan ditulis lewat `content/thin.js`.

## Autentikasi

1. `LoginView` memanggil `useAuth().login({ email, password })` → `POST /api/admin/login`.
2. Token disimpan di localStorage dan dikirim otomatis oleh `useApi` sebagai `Authorization: Bearer <token>`.
3. `router/guards.js` menolak rute `requiresAuth` bila belum login atau token kedaluwarsa, lalu mengarahkan ke `/admin/login?redirect=<tujuan>`.
4. Respons 401 dari server di mana pun menghapus token dan kembali ke halaman login.
5. Token berlaku `SANCTUM_EXPIRATION` menit (bawaan 1 hari).

## Portal anggota E11

[Alur akun, akses, media dan versi profil](portal-anggota.md) melengkapi autentikasi admin di atas. Rute portal diimpor dari `backend/routes/portal.php`. Editor memakai `MemberEditorView` dalam mode personal. Laravel memisahkan peran akun dari profesi yang tampil di profil.
