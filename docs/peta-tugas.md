# Peta Tugas

Kondisi per **4 Desember 2026**. Status terbaru selalu ada di [board GitHub Projects](https://github.com/users/codebetterthanyesterday/projects/1). Dokumen ini menjelaskan hal yang tidak terlihat di board: urutan pengerjaan, ketergantungan antartugas, dan kode yang sudah tersedia untuk tiap tugas.

Nama branch dan reviewer setiap tugas tertulis di issue-nya. Tugas berlabel `P2 (opsional)` dikerjakan setelah semua tugas inti selesai.

## Yang sudah selesai

| Bagian | Isi | Issue |
| ------ | --- | ----- |
| Fondasi (E1) | Setup Vue & Laravel, router bertingkat, `useApi`, login Sanctum, guard, AdminLayout, halaman Akun | #20 sampai #27 |
| Sistem desain & halaman publik (E2) | Token desain, layout publik, komponen dasar, UiState, Beranda, Tentang, transisi tirai | #28 sampai #34 |
| Backend anggota & proyek | Skema `members`, `projects`, `categories`, API publik proyek & anggota, API admin anggota | #37, #38, #55, #56 |
| Testing awal | Unit test `useApi` & `useAuth`, E2E login admin, Playwright terpasang | #71, #72 |
| Repo | Template PR, board, label, milestone | #84 |

Artinya setiap anggota sudah bisa langsung memakai: token desain, komponen dasar, pola `UiState`, `useApi`, rute untuk semua halaman, data contoh dari seeder, dan endpoint publik `/api/projects` serta `/api/members`.

## Tugas yang membuka jalan bagi anggota lain

Kerjakan tugas berikut lebih dulu, karena tugas orang lain bergantung padanya:

| Tugas | Pemilik | Dibutuhkan oleh |
| ----- | ------- | --------------- |
| E4-01 `FormField` (#46) | Deopatria | Form kontak E6-02 (Rizki), CMS anggota E5-06 (Junhaikal), editor proyek E4-03 |
| E3-06 API admin proyek (#42) | Adam | CMS proyek E3-07, editor proyek E4-03 & E4-06 (Deopatria), Ikhtisar E6-07 (Rizki) |
| E3-04 `ProjectCard` di daftar proyek (#40) | Adam | Pratinjau editor E4-05 (Deopatria), tab Karya profil anggota E5-05 (Junhaikal) |
| E4-02 API media (#47) | Deopatria | `ImageUploader` E4-04, foto anggota di CMS E5-06 (Junhaikal) |
| E6-01 API kontak (#63) | Rizki | Form & alur kontak E6-02, E6-03, tombol "Hubungi" di profil anggota E5-05 |
| E7-09 data tiruan E2E bersama (#79) | Junhaikal | Semua E2E halaman publik (E7-04, E7-06, E7-11, E7-13) |
| E3-07 `AdminTable` & `FilterBar` (#43) | Adam | CMS anggota E5-06, kotak pesan E6-06 |

Jika tugas yang kamu butuhkan belum selesai, kamu bisa membuat branch dari branch pemiliknya, atau membuat versi sederhana lalu menggantinya setelah versi pemilik di-merge. Beri tahu pemiliknya di issue.

## Yudi: Halaman Publik & Sistem Desain (E2)

Semua tugas inti E2 sudah selesai. Sisa tugas:

| Issue | Tugas | Yang sudah tersedia | Catatan |
| ----- | ----- | ------------------- | ------- |
| #73 E7-03 | Unit test AppModal, StatusBadge, UiState, toggle tema | `components/__tests__/AppModal.spec.js`, `StatusBadge.spec.js`, `UiState.spec.js`, `composables/__tests__/useTheme.spec.js` sudah ada | Periksa kriteria di issue, tambahkan test komponen `ThemeToggle` dan kasus yang belum diuji, lalu tutup issue. |
| #74 E7-04 | E2E navigasi publik, toggle tema, 404 | `e2e/transisi.spec.js` berisi contoh API publik tiruan | Klik semua menu navbar (desktop) dan dock (HP), tema tetap setelah reload, URL acak menampilkan 404. |
| #87 E8-04 | Slide Modul 2 + sistem desain | [pemetaan-modul.md](pemetaan-modul.md) bagian Modul 2, `tokens.css` | |
| #35, #36 | P2: pengaturan situs | | Ditunda sampai tugas inti tim selesai. |

Yudi juga paling tepat menjadi pemeriksa kesesuaian tampilan dengan prototype saat mereview pull request halaman publik anggota lain.

## Adam: Katalog & Kelola Proyek (E3)

Urutan yang disarankan: **E3-06 → E3-03 → E3-04 → E3-05 → E3-07 → E3-08 → E3-09**, lalu test E7-05 dan E7-06.

| Issue | Tugas | Yang sudah tersedia | Catatan |
| ----- | ----- | ------------------- | ------- |
| #42 E3-06 | API admin proyek | Model `Project` (slug otomatis, `published_at` otomatis), `ProjectResource`, `ProjectSeeder`. Contoh lengkap: `Admin/MemberController.php` + `MemberRequest.php` + `AdminMemberApiTest.php` | Ikuti pola API admin anggota. Sinkronkan anggota tim proyek lewat pivot `project_member` (`contribution`, `sort_order`). |
| #39 E3-03 | `useProjects` lengkap | `composables/useProjects.js` versi publik (`projects`, `loading`, `loaded`, `error`, `fetchProjects`, `useProject`, `useProjectCount`) | Sudah dipakai Beranda dan `ProjectsView`. Tambahkan filter, urutan, dan CRUD admin tanpa merusak yang sudah dipakai. |
| #40 E3-04 | Halaman daftar proyek | `views/public/ProjectsView.vue` sudah memanggil API dengan `UiState` (tampilan daftar sementara), `ProjectArt`, `SkillBadge` | Desain: `ProjectsView`, `ProjectCard`, `CategoryFilter` di prototype. Filter kategori lewat `?category=` di API. |
| #41 E3-05 | Detail proyek | `GET /api/projects/{slug}` sudah mengirim `members`; `useProject()`; rute `project-detail` dengan prop `slug` | Slug tidak dikenal → 404. Tautan anggota ke `/team/:slug`. Pakai `setBreadcrumbLabel(project.title)`. |
| #43 E3-07 | CMS daftar proyek | Rute `/admin/projects`, `StatusBadge`, `AppButton` | Buat `AdminTable` dan `FilterBar` cukup umum karena dipakai CMS anggota dan kotak pesan. |
| #44 E3-08 | Status & unggulan | `StatusBadge kind="project"` | Butuh endpoint PATCH status/featured di backend (bisa bersama E3-06). |
| #45 E3-09 | Hapus + Urungkan | `AppModal`, `toast(..., { action: { label: 'Urungkan', onClick }, duration: 6000 })` | Hapus di tampilan dulu, panggil DELETE setelah toast hilang tanpa diurungkan. |
| #75, #76 | Test E7-05, E7-06 | Contoh: `useApi.spec.js`, `e2e/admin-login.spec.js` | |
| #88 E8-05 | Slide Modul 4 | | |

## Deopatria: Editor Proyek & Media (E4)

Urutan yang disarankan: **E4-01 → E4-02 → E4-04 → E4-03 → E4-05 → E4-06 → E4-07 → E4-08**, lalu test E7-07 dan E7-08.

| Issue | Tugas | Yang sudah tersedia | Catatan |
| ----- | ----- | ------------------- | ------- |
| #46 E4-01 | `FormField` | Pola error per kolom di `views/admin/AccountView.vue` dan `LoginView.vue`; `useApi().fieldErrors` | Dibutuhkan tiga anggota lain, kerjakan paling awal. Setelah selesai, ganti input di LoginView dan AccountView dengan `FormField`. |
| #47 E4-02 | API media | Kolom `members.photo_media_id` dan `projects.cover_media_id` sudah ada tanpa foreign key | Buat tabel `media`, lalu tambahkan foreign key ke dua kolom itu di migrasi baru. Jalankan `php artisan storage:link`. |
| #49 E4-04 | `ImageUploader` | `apiFetch` sudah mendukung `FormData` | Dipakai juga oleh CMS anggota (foto). |
| #48 E4-03 | Editor proyek bertab | Rute `/admin/projects/new` dan `/admin/projects/:id` sudah mengarah ke `views/admin/ProjectEditorView.vue` (kerangka) | Butuh API admin proyek E3-06 (Adam). Desain: bagian editor di `AdminProjects` prototype. |
| #50 E4-05 | Pratinjau 2fr:1fr | | Pakai `ProjectCard` dari E3-04 (Adam) agar pratinjau sama dengan halaman publik. |
| #51 E4-06 | Alur proyek baru → terbit | `fieldErrors` dari 422, `useToast` | Setelah simpan, `router.push` ke daftar proyek dengan toast. |
| #52 E4-07 | `useDraft` | Contoh `watch` ke localStorage: `composables/useTheme.js` | Kunci localStorage berawalan `portofolio.` |
| #53 E4-08 | Peringatan belum disimpan | `AppModal` | Berlaku di editor proyek dan editor anggota (koordinasi dengan Junhaikal). |
| #77, #78 | Test E7-07, E7-08 | | |
| #89 E8-06 | Slide Modul 3 | | |
| #54 | P2: skor kelengkapan | | Ditunda. |

## Junhaikal: Profil Anggota (E5) & setup Playwright (E7)

Backend anggota (E5-01, E5-02) sudah selesai. Urutan yang disarankan: **E7-09 → E5-03 → E5-04 → E5-05 → E5-06 → E5-07**, lalu test E7-10 dan E7-11.

| Issue | Tugas | Yang sudah tersedia | Catatan |
| ----- | ----- | ------------------- | ------- |
| #79 E7-09 | Setup Playwright | Playwright terpasang, `playwright.config.js` (desktop + HP), skrip `npm run test:e2e`, `e2e/support/mock-api.js` (khusus login admin), panduan di [testing.md](testing.md) | Sisa: data tiruan publik bersama (anggota & proyek, diambil dari `backend/database/seeders/data/*.php`) di `e2e/support/`, supaya E2E anggota lain tidak menulis ulang. |
| #57 E5-03 | `useMembers` lengkap | `composables/useMembers.js` versi publik (`members`, `loading`, `loaded`, `error`, `fetchMembers`, `useMember`) | Sudah dipakai Beranda, `TeamView`, `TeamPhoto`, dan dropdown Tim di header. Tambahkan computed tersedia/urut dan CRUD admin tanpa merusak yang sudah dipakai. |
| #58 E5-04 | Halaman Tim | `views/public/TeamView.vue` sudah memanggil API dengan `UiState` (tampilan daftar sementara), `MemberAvatar`, `StatusBadge kind="member"` | Desain: `TeamView` dan `MemberCard` di prototype. Warna pita dari `tone`. |
| #59 E5-05 | Detail anggota | `GET /api/members/{slug}` sudah mengirim `experiences` dan `projects`; `useMember()`; rute `member-detail` dengan prop `slug`; tirai sudah memakai nama depan anggota | Tab Karya / Pengalaman sebagai rute anak. Tombol "Hubungi" ke `/contact/:slug` (rute dibuat Rizki di E6-03). Slug tidak dikenal → 404. |
| #60 E5-06 | CMS anggota | API admin lengkap: `GET/POST/PUT/PATCH/DELETE /api/admin/members`, validasi 422 berbahasa Indonesia | Butuh `FormField` (E4-01), `AdminTable` (E3-07), `ImageUploader` (E4-04). |
| #61 E5-07 | `RepeaterField` pengalaman | API menerima `experiences: [{ period, title, org, description }]`; urutan array disimpan sebagai `sort_order` | Mengirim `experiences` mengganti seluruh daftar pengalaman anggota. |
| #80, #81 | Test E7-10, E7-11 | | |
| #90 E8-07 | Slide bedah web + strategi testing | [testing.md](testing.md) | |
| #62 | P2: urutan drag-and-drop | | Ditunda. |

## Rizki: Kontak, Kotak Pesan & Ikhtisar (E6)

Urutan yang disarankan: **E6-01 → E6-02 → E6-03 → E6-04 → E6-05 → E6-06 → E6-07 → E6-09**, lalu test E7-12 dan E7-13.

| Issue | Tugas | Yang sudah tersedia | Catatan |
| ----- | ----- | ------------------- | ------- |
| #63 E6-01 | API kontak publik | Pola: Form Request + Resource + feature test (lihat [arsitektur.md](arsitektur.md)) | Tabel `messages` dengan `to_member_id` opsional (foreign key ke `members`) dan nomor referensi `MSG-26-xxxx`. |
| #64 E6-02 | Form kontak berbentuk kalimat | `views/public/ContactView.vue` (kerangka), fungsi `validateContact` di prototype | Butuh `FormField` (E4-01). |
| #65 E6-03 | Alur kontak → tiket | Rute `contact` | Tambahkan rute `/contact/:slug` dan halaman tiket. Junhaikal memakai `/contact/:slug` untuk tombol "Hubungi". |
| #66 E6-04 | API admin pesan + dashboard | | `GET /api/admin/dashboard` juga menghitung proyek dan anggota. |
| #67 E6-05 | `useMessages` | Menu Pesan sudah ada di rail admin (`config/site.js`, `admin-messages`) | `unreadCount` sebagai state singleton agar badge di rail ikut berubah. |
| #68 E6-06 | Kotak pesan rail & pane | Rute `/admin/messages` (kerangka), `StatusBadge kind="message"` | Desain: `AdminMessages` di prototype. Di HP isi pesan berupa sheet (`AppModal`). |
| #69 E6-07 | Ikhtisar dashboard | Rute `/admin` (kerangka), halaman tujuan setelah login | Desain: `AdminOverview` di prototype. |
| #102 E6-09 | Halaman "Pesan saya" | Desain `MessagesView` di prototype | Rute `/messages`, nomor referensi disimpan di localStorage, endpoint publik `GET /api/messages/{ref}`. |
| #82, #83 | Test E7-12, E7-13 | | |
| #91 E8-08 | Slide Modul 5 & 6 | | |
| #70 | P2: tempat sampah | | Ditunda. |

## Fathin: Scrum & Presentasi (E8)

| Issue | Tugas |
| ----- | ----- |
| #85 E8-02 | Rekap Scrum (planning, review, retro) + tabel kontribusi |
| #86 E8-03 | Slide Modul 0 & 1, arsitektur, manajemen tim |

## Untuk semua anggota

- Lengkapi data profilmu sendiri di `backend/database/seeders/data/members.php` (peran, bio, skill, kota, pengalaman, tautan sosial). Kota, keahlian, dan pengalaman masih kosong.
- Perbarui [pemetaan-modul.md](pemetaan-modul.md) saat tugasmu menerapkan materi modul, karena dokumen ini menjadi bahan presentasi.
- Perbarui tabel di dokumen ini bila urutan atau ketergantungan tugas berubah.
