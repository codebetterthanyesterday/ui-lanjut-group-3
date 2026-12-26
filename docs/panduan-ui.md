# Panduan UI

## Prototype sebagai acuan tampilan

Desain final ada di [docs/prototype/portofolio-prototype.html](prototype/portofolio-prototype.html). File ini berdiri sendiri (Vue 3 dari CDN), jadi cukup dibuka langsung di browser.

- **Navigasi** memakai hash: `#team`, `#team-raka`, `#projects`, `#project-<id>`, `#contact`, `#messages`, `#login`, `#admin`, `#admin-projects`, `#admin-members`, `#admin-messages`.
- **Login demo** prototype: `admin@rinai.studio` / `rinai123`. Ini hanya untuk prototype. Aplikasi asli memakai akun dari `backend/.env`.
- **Tombol "Prototype"** di pojok kanan bawah (atau "Kontrol prototype" di admin) mensimulasikan API normal, lambat, gagal, dan kosong. Pakai untuk melihat desain keadaan memuat, gagal, dan kosong.
- **Isi data** di prototype fiktif (tim "Rinai Studio"). Di aplikasi asli, data datang dari API, sedangkan nama situs, email, dan teks statis diambil dari `frontend/src/config/`.
- Cek tampilan HP dengan DevTools (mode perangkat) di lebar 375px. Prototype dan aplikasi memakai batas utama `max-width: 900px` untuk berpindah ke tata letak HP.

### Cara membaca kode prototype

Semua CSS ada di `<style>` di bagian atas file, lalu komponen Vue ditulis sebagai objek JavaScript. Cari nama komponen dengan Ctrl+F:

| Komponen di prototype                         | Dipakai untuk tugas            |
| --------------------------------------------- | ------------------------------ |
| `TeamView`, `MemberCard`                      | E5-04 Halaman Tim              |
| `MemberView`, `TabAbout`, `TabProjects`, `TabExperience` | E5-05 Detail anggota |
| `ProjectsView`, `ProjectCard`, `CategoryFilter`, `SearchBar` | E3-04 Daftar proyek |
| `ProjectView`                                 | E3-05 Detail proyek            |
| `ContactView`, fungsi `validateContact`       | E6-02, E6-03 Form & alur kontak |
| `MessagesView`                                | E6-09 Pesan saya               |
| `AdminOverview`                               | E6-07 Ikhtisar dashboard       |
| `AdminProjects`                               | E3-07, E3-08, E3-09, E4-03 sampai E4-08 |
| `AdminMembers`                                | E5-06, E5-07                   |
| `AdminMessages`                               | E6-06 Kotak pesan              |
| `ConfirmModal`                                | Konfirmasi hapus (E3-09, E7-11) |

Saat memindahkan desain ke aplikasi:

1. Salin struktur HTML dan nilai CSS dari prototype.
2. Ganti nama variabel CSS prototype dengan token aplikasi (tabel di bawah).
3. Pecah menjadi komponen `.vue` dengan `<style scoped>`.
4. Ganti data contoh dengan data dari composable.

| Variabel prototype | Token aplikasi                |
| ------------------ | ----------------------------- |
| `--bg`             | `--color-bg`                  |
| `--surface`, `--surface2` | `--color-surface`, `--color-surface-2` |
| `--ink`, `--muted` | `--color-ink`, `--color-muted` |
| `--line`, `--line2` | `--color-line`, `--color-line-strong` |
| `--blue`, `--sage`, `--lime` | `--color-accent-blue`, `--color-accent-sage`, `--color-accent-lime` |
| `--on`             | `--color-on-accent`           |
| `--pri-bg`, `--pri-fg` | `--color-primary`, `--color-on-primary` |
| `--danger`, `--danger-bg` | `--color-danger`, `--color-danger-bg` |
| `--ease`, `--spring` | `--ease-out`, `--ease-spring` |
| `--gut`            | `--gutter`                    |

## Token desain

Semua token ada di [`frontend/src/assets/tokens.css`](../frontend/src/assets/tokens.css). Warna otomatis menyesuaikan tema terang dan gelap lewat `light-dark()`, jadi jangan menulis warna tema secara manual.

| Kelompok   | Token                                                                      |
| ---------- | -------------------------------------------------------------------------- |
| Palet      | `--palette-blue` #D8DFE9, `--palette-sage` #CFDECA, `--palette-lime` #EFF0A3, `--palette-dark` #212121, `--palette-paper` #F6F5FA |
| Warna peran | `--color-bg`, `--color-surface`, `--color-ink`, `--color-muted`, `--color-line`, `--color-primary`, `--color-danger`, `--color-success`, `--color-accent-*` |
| Jarak      | `--space-1` 4px, `-2` 8px, `-3` 12px, `-4` 16px, `-5` 24px, `-6` 32px, `-7` 48px, `-8` 72px, `--gutter`, `--container` 1320px |
| Tipografi  | `--text-xs` 13px sampai `--text-4xl` 56px, `--text-display`; `--weight-thin` 300, `-regular` 500, `-semibold` 600, `-bold` 800, `-black` 900 |
| Radius     | `--radius-sm` 6px sampai `--radius-3xl` 30px, `--radius-pill`              |
| Bayangan   | `--shadow-pop`, `--shadow-float`, `--shadow-sheet`, `--shadow-toast`       |
| Kaca       | `--pane` (lembar), `--pane-bar` (header), `--pane-strong` (menu, dialog), `--pane-photo*` (di atas foto), `--pane-dark`, `--pane-edge`, `--pane-shine`, `--pane-shadow`, `--pane-blur` |
| Gerak      | `--ease-out`, `--ease-spring`, `--duration-fast` 0.2s, `-base` 0.3s, `-slow` 0.45s |
| Lapisan    | `--z-header`, `--z-dock`, `--z-wipe`, `--z-modal`, `--z-toast`             |

Aturan:

- Warna **wajib** memakai token. Ukuran kecil yang khas prototype (mis. `padding: 14px 18px`) boleh ditulis dalam px agar sama persis.
- Durasi animasi memakai token `--duration-*` supaya otomatis mati saat pengguna memilih "kurangi gerakan".
- Warna pita anggota dan proyek datang dari kolom `tone` (`blue`, `sage`, `lime`). Ubah menjadi warna dengan `var(--color-accent-${tone})`.
- Font Urbanist sudah dibundel lewat `@fontsource-variable/urbanist`. Jangan menambah tautan Google Fonts.

Kelas global di `base.css` yang bisa langsung dipakai: `.wrap` (kontainer + gutter), `.page` (jarak atas-bawah halaman), `.ptitle` (judul halaman raksasa), `.thin` (huruf tipis 300), `.sec` dan `.sec-t` (bagian halaman dan kepalanya), `.h2`, `.iconbtn`, `.sr-only`.

## Komponen dasar yang wajib dipakai

Semua ada di `frontend/src/components/`. Baca komentar di atas tiap file untuk daftar props lengkap.

| Komponen        | Kegunaan dan contoh |
| --------------- | ------------------- |
| `AppButton`     | Semua tombol dan tautan berbentuk tombol. `variant`: primary, accent, soft, ghost, danger. `size="sm"`, `block`, `icon`, `iconRight`, `loading`, `disabled` + `disabledReason`, `to` (RouterLink), `href`. <br>`<AppButton :to="{ name: 'contact' }" icon-right="arrowR">Hubungi</AppButton>` |
| `AppModal`      | Dialog dan sheet bawah di HP. Props `open`, `title`, event `close`, slot `head`, default, `footer`. <br>`<AppModal :open="ask" title="Hapus proyek?" @close="ask = false">…<template #footer>…</template></AppModal>` |
| `useToast` + `AppToast` | Notifikasi singkat. `AppToast` sudah dipasang di `App.vue`. <br>`toast('Proyek disimpan')`, `toast('Gagal', { bad: true })`, `toast('Dihapus', { action: { label: 'Urungkan', onClick: restore }, duration: 6000 })` |
| `UiState`       | Empat keadaan data: `loading`, `error` (+ event `retry`), `empty`, lalu slot default untuk data. `skeleton`: `rows` atau `works`. Slot `empty-actions` untuk tombol di keadaan kosong. |
| `EmptyState`, `SkeletonBlock` | Bagian dari `UiState`; boleh dipakai langsung bila butuh tata letak khusus. |
| `StatusBadge`   | Chip status. `kind`: `project` (draft, published, archived), `message` (sent, read, replied), `member` (true/false). |
| `ProjectArt`    | Gambar sampul generatif per proyek (dari `slug` dan `tone`) selama foto asli belum ada. |
| `MemberAvatar`  | Avatar generatif per anggota, `round` untuk versi bulat. |
| `SkillBadge`    | Chip skill/teknologi. `tone`: kosong, blue, sage, lime, line. |
| `AppIcon`       | Ikon garis. Nama yang tersedia ada di objek `PATHS`; tambahkan path baru di sana bila perlu. |
| `RichTextEditor` | Editor teks berformat, `v-model` berupa Markdown. `mode="full"` untuk cerita panjang, `"compact"` untuk teks pendek. `"thin"` untuk teks CMS satu paragraf dengan tombol Huruf tipis; nilainya teks berpenanda `_kata_`, bukan Markdown. `outline` menambah tombol Pakai kerangka saat isi kosong. Pasang di slot `FormField` (`v-bind` seluruh slot props). Tiptap dimuat malas, jadi jangan impor `rich-text/EditorCore.vue` langsung. |
| `RichText`      | Menampilkan kolom `*_html` dari API lewat prop `html`; `text` dipakai bila HTML tidak ada. Jangan pernah mengisi `html` dengan ketikan pengguna. |
| `ThemeToggle`   | Tombol tema sistem/terang/gelap di header publik. Di panel, tema dipilih lewat `ThemePicker` pada menu akun. |
| `PageBreadcrumb` (publik), `AdminBreadcrumb` (admin) | Breadcrumb otomatis dari `meta.parent` pada rute. |

**Format richtext per mode**

| Mode | Format | Dipakai di |
| ---- | ------ | ---------- |
| `full` | Judul, subjudul, tebal, miring, tautan, daftar, daftar bernomor, kutipan, kode, garis pemisah | Cerita proyek |
| `compact` | Tebal, miring, tautan, daftar, daftar bernomor | Tentang dan deskripsi pengalaman |
| `thin` | Huruf tipis | Manifesto (lewat jenis isian `thinText` di `content/fields.js`) |

Toolbar adalah satu perhentian Tab: Shift+Tab dari area tulis masuk ke toolbar, panah kiri dan kanan berpindah tombol, Enter menjalankannya.

Komponen yang masih harus dibuat (direncanakan di backlog) dan akan dipakai bersama:

| Komponen       | Tugas  | Dipakai juga oleh |
| -------------- | ------ | ----------------- |
| `FormField`    | E4-01  | Form kontak (E6-02), login, editor proyek & anggota (E4-03, E5-06) |
| `ImageUploader`| E4-04  | Editor proyek, editor anggota (foto) |
| `ProjectCard`  | E3-04  | Pratinjau editor (E4-05), profil anggota (E5-05) |
| `AdminTable`, `FilterBar` | E3-07 | CMS anggota (E5-06), kotak pesan (E6-06) |
| `ChipInput`    | E5-06  | Editor proyek (stack teknologi) |
| `RepeaterField`| E5-07  | Editor proyek (highlights) |

Buat komponen bersama ini cukup umum (data lewat props dan `v-model`, tampilan khusus lewat slot), lalu letakkan di `frontend/src/components/` (atau `components/admin/` bila hanya untuk dashboard). Bila tugasmu butuh komponen yang belum selesai, buat versi sederhana di branch-mu lalu koordinasikan dengan pemiliknya, atau buat branch dari branch pemiliknya.

### Pola panel Admin dan Anggota

Kedua panel memakai `layouts/DashboardLayout.vue` dan gaya bersama `assets/panel.css`. Aturannya:

- **Kaca** hanya untuk lapisan yang mengambang: rail, dock, bilah editor, menu, dan dialog. Isi halaman memakai lembar polos (`.leaf`) supaya mudah dibaca.
- **Menu**: tautan utama di rail. Akun, tema, tempat sampah, dan keluar ada di menu akun (desktop) atau "Lainnya" (HP).

| Komponen (`components/admin/`) | Kegunaan |
| ------------------------------ | -------- |
| `CollapseSection` | Satu bagian buka-tutup. `v-model:open`, `title`, `summary` (tampil saat tertutup), `invalid`. Kelola banyak bagian dengan `useSections`; panggil `reveal(...)` untuk membuka bagian yang berisi galat. |
| `EditorBar` | Bilah lengket editor: tombol kembali, judul, slot `status`, dan slot default untuk tombol simpan. |
| `ActionMenu` | Menu titik tiga untuk aksi baris. `label` wajib diisi, isinya tombol atau tautan biasa. |

### Kaca di situs publik

Lapisan kaca situs publik ada di `assets/glass.css`, berlaku di dalam `.public-layout.glass`, dan menumpuk di atas gaya tiap komponen. Cahaya latarnya digambar `SiteAmbient`. Aturannya:

- **Kaca** hanya untuk yang mengambang (header, dock, menu, dialog) atau yang menumpuk di atas gambar dan warna. Judul raksasa, garis tinta, dan teks panjang tetap di latar polos.
- Tulis `-webkit-backdrop-filter` **sebelum** `backdrop-filter`. Bila terbalik, build produksi membuang properti yang baku dan blur hilang di Chrome.
- Pengaturan "kurangi transparansi" mengganti kaca dengan warna solid lewat token `--pane*`, jadi jangan menulis warna kaca langsung.
- `StepStairs` (cara kerja) dan `JourneyLine` (perjalanan) di halaman Tentang memakai `useWalk` untuk langkah aktif, tombol panah, dan putar otomatis sekali di desktop.

## Pola keadaan UI

Setiap halaman yang memuat data dari API harus menampilkan empat keadaan dengan desain prototype:

| Keadaan  | Tampilan                                             | Cara di kode |
| -------- | ---------------------------------------------------- | ------------ |
| Memuat   | Skeleton berbentuk mirip konten                      | `UiState :loading` |
| Gagal    | Pesan dari `error.message` + tombol "Coba lagi"      | `UiState :error` + `@retry` |
| Kosong   | Ikon, judul, teks, dan tombol aksi                   | `UiState :empty` + slot `empty-actions` |
| Berhasil | Data                                                 | slot default |

Untuk form: tombol kirim memakai `:loading`, pesan dari 422 tampil di bawah kolom yang salah (`fieldErrors.kolom`), dan hasil sukses atau gagal diberitahukan lewat toast.

### Nonaktif dan loading

Warna dan perilakunya diatur di satu tempat: `BaseButton`, yang dipakai `AppButton`, `IconButton`, dan item menu. Jangan menulis gaya `:disabled` sendiri.

| Keadaan                                       | Yang dilakukan                                                                      |
| --------------------------------------------- | ----------------------------------------------------------------------------------- |
| Isian belum lengkap atau salah                | Tombol kirim tetap aktif. Saat ditekan, tampilkan galat dan fokus ke isian pertama  |
| Belum ada perubahan, batas tercapai, di ujung | `disabled` dengan `disabled-reason`. Tombol tetap bisa difokus dan alasannya dibaca |
| Sedang mengirim                               | `loading` di tombol yang ditekan, tombol lain `disabled`, isian di dalam `FormLock` |
| Peran tidak berhak atau aksinya tidak relevan | Sembunyikan dengan `v-if`                                                           |
| Isi terkunci tapi perlu dibaca                | Tampilkan sebagai bacaan dengan pemberitahuan                                       |
| Jaringan atau server gagal                    | Tombol aktif lagi, isian tidak hilang, pesan galat tampil                           |

- `useFormState({ dirty })` untuk satu form: `run('save', simpan)`, `isRunning('save')`, `submitting`, dan `saveReason`. Panggilan kedua diabaikan selama yang pertama berjalan.
- `useRowActions()` untuk daftar: status sibuk per baris, jadi satu baris tidak mengunci baris lain.
- `ActionMenu` dan `AppModal` menerima `busy`. Dialog yang sibuk tidak bisa ditutup.
- `providePendingUploads()` di editor supaya tombol simpan menunggu unggahan gambar.
- Status nonaktif bukan pengaman. Backend tetap menolak aksi yang tidak diizinkan.

## Teks antarmuka

- Bahasa Indonesia yang santai tapi rapi, mengikuti nada prototype ("Belum ada karya", "Coba lagi", "Dihapus. Urungkan").
- Label status: Draf, Terbit, Arsip; Baru, Dibaca, Dibalas; Tersedia, Sibuk.
- Nama situs, email, dan tagline diambil dari `config/site.js`, jangan ditulis langsung di komponen.
