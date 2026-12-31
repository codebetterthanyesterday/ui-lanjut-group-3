# Testing

Rubrik menilai dua jenis test: **unit test** dan **functional test**. Backend juga punya feature test sendiri. Setiap anggota menulis test untuk fiturnya (issue E7 dengan label `anggota: Nama`).

| Jenis            | Alat                         | Lokasi                                   | Perintah |
| ---------------- | ---------------------------- | ---------------------------------------- | -------- |
| Unit test        | Vitest + Vue Test Utils      | `frontend/src/**/__tests__/*.spec.js`    | `npm run test:unit` |
| Functional (E2E) | Playwright                   | `frontend/e2e/*.spec.js`                 | `npm run test:e2e` |
| Feature test API | PHPUnit (Laravel)            | `backend/tests/Feature/*Test.php`        | `php artisan test` |
| Uji API terdokumentasi | Postman + Newman         | `postman/*.json`                         | `npx newman run postman/3s-studio-api.postman_collection.json -e postman/lokal.postman_environment.json` |

Jumlah per 31 Desember 2026:

| Suite | Hasil |
| ----- | ----- |
| Vitest | 818 test di 105 berkas |
| Playwright | 194 test di 26 berkas: 179 lulus, 15 dilewati karena khusus desktop atau khusus HP |
| PHPUnit | 306 test, 1.788 assertion |

## Unit test (Vitest)

```sh
cd frontend
npm run test:unit                 # mode watch
npx vitest run                    # sekali jalan
npx vitest run src/composables    # hanya satu folder
npx vitest --ui                   # tampilan di browser, cocok untuk demo
```

Letakkan file test di folder `__tests__/` di samping file yang diuji, dengan nama `NamaFile.spec.js`.

**Menguji composable yang memanggil API.** Ganti `fetch` global dengan fungsi tiruan, lalu periksa state composable. Contoh lengkap ada di `src/composables/__tests__/useApi.spec.js`.

```js
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useMembers } from '../useMembers'

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

beforeEach(() => vi.stubGlobal('fetch', vi.fn()))

it('memuat anggota dari API', async () => {
  fetch.mockResolvedValueOnce(json(200, { data: [{ slug: 'yudi', name: 'Yudi' }] }))
  const { members, fetchMembers } = useMembers()
  await fetchMembers()
  expect(members.value).toHaveLength(1)
})
```

**Menguji komponen.** Pakai `mount` dari `@vue/test-utils`, isi props atau slot, lalu periksa teks, kelas, atau event yang dipancarkan. Contoh: `src/components/__tests__/AppModal.spec.js` (slot footer dan event `close`), `StatusBadge.spec.js`, `UiState.spec.js`.

Jika komposable menyimpan state singleton (mis. `useToast`), kosongkan state di `beforeEach` agar test tidak saling memengaruhi.

## Functional test (Playwright)

Langkah awal untuk setiap anggota tim setelah clone atau pull repository:

```sh
cd frontend
npm ci                             # instal versi dari package-lock.json
npx playwright install chromium   # sekali saja
npm run test:e2e -- admin-login.spec.js --project=desktop  # tes contoh
npm run test:e2e                  # seluruh tes; Vite otomatis di port 4173
npx playwright show-report        # laporan HTML hasil terakhir
```

Tes contoh dijalankan melalui skrip npm yang sama dengan suite penuh. Jika Chromium
gagal diluncurkan karena izin MachPort pada sandbox macOS, jalankan perintah di
Terminal biasa; workflow GitHub Actions pada setiap PR juga menjalankan tes yang
sama di desktop dan mobile. Catat hasil tes contoh per anggota pada rekap Scrum
sebelum menandai verifikasi tim selesai.

Setiap test berjalan dua kali: `desktop` (1280×800) dan `mobile` (Pixel 7). Gunakan `isMobile` dari argumen test bila alurnya berbeda di HP (mis. navigasi lewat dock).

**Backend tidak perlu dijalankan.** API ditiru dengan `page.route`, sehingga test cepat dan hasilnya selalu sama. Ada dua contoh:

- `e2e/support/mock-api.js` meniru login bersama (`POST /auth/login`), pengambilan sesi (`GET /admin/me` atau `GET /auth/me`), dan logout sesuai peran; fixture memeriksa token. Fungsi `mockApi(page)` mengembalikan daftar panggilan API untuk diperiksa, dan `seedSession(page, token)` menyimulasikan admin yang sudah login.
- `e2e/transisi.spec.js` meniru API publik (`/members`, `/projects`) langsung di dalam file test.

Untuk fitur baru, tambahkan endpoint tiruan yang kamu butuhkan. Jika endpoint itu juga berguna untuk anggota lain (mis. data anggota dan proyek publik), tambahkan di `e2e/support/` agar bisa dipakai bersama. Ikuti bentuk JSON di [arsitektur.md](arsitektur.md).

### Menguji richtext

`e2e/richtext.spec.js` mencakup cerita proyek, tinjauan admin, profil anggota, manifesto, halaman publik, dan toolbar lewat keyboard.

HTML tiruannya diambil dari `backend/tests/Fixtures/rich-text.json`. Berkas yang sama diuji `RichTextTest` (konverter PHP) dan `markdown.spec.js` (editor), jadi yang ditulis, dikirim API, dan tampil di situs dijaga tetap sama. Untuk contoh baru, tambahkan `nama`, `markdown` persis seperti tulisan editor, dan `html` hasil konverter.

Saat mengetik di editor, pastikan kursor sudah berada di tempatnya (fungsi `caretIn`) sebelum memanggil `page.keyboard.type`.

Tips menulis E2E:

- Cari elemen lewat peran dan teks yang dilihat pengguna: `page.getByRole('button', { name: 'Kirim' })`, `page.getByLabel('Email')`.
- Tunggu hasil dengan `expect(...).toBeVisible()`, bukan `waitForTimeout`.
- Uji satu alur pengguna per test, sesuai judul issue (mis. "kirim form kontak sampai tiket").

## Feature test backend (PHPUnit)

```sh
cd backend
php artisan test                         # semua test, SQLite in-memory
php artisan test --filter=PublicProjectApiTest
./vendor/bin/pint                        # merapikan gaya kode PHP
```

Test memakai database di memori, jadi tidak mengubah `database.sqlite`. Contoh pola: `tests/Feature/AdminMemberApiTest.php` (401 tanpa token, 422 data salah, 201 saat membuat, 204 saat menghapus) dan `PublicProjectApiTest.php` (draf tidak tampil di publik).

## Sebelum membuka pull request

```sh
cd frontend && npm run lint && npx vitest run && npm run test:e2e
cd backend && php artisan test           # bila ada perubahan backend
```

## Playwright di GitHub Actions

Workflow Playwright berjalan pada setiap push dan pull request ke `main`. Run push menguji commit branch. Run pull request menguji hasil penggabungan sementara dengan `main`. Keduanya memakai Node 24, Chromium, dua worker dan API tiruan. Tes Laravel tetap dijalankan terpisah.

Buka tab **Checks** pada PR, pilih **Chromium desktop dan ponsel**, lalu buka ringkasan run. Unduh artefak `playwright-report` dalam tujuh hari. Ekstrak folder dan buka `index.html` untuk melihat hasil desktop dan ponsel, tangkapan layar tes yang gagal serta trace percobaan ulang pertama.

Untuk mengulang satu skenario dari folder `frontend`, jalankan `npm run test:e2e -- portal.spec.js --project=mobile`. Ganti `mobile` dengan `desktop` untuk layar besar.

## Visual acceptance review (Admin dan Anggota)

Jalankan dari Terminal pada folder `frontend/`:

```sh
npm run test:visual
```

Jika Chromium belum tersedia, jalankan `npx playwright install chromium`.
Konfigurasi terpisah menggunakan port 4174 dan fixture API lokal (tidak mengubah
basis data Laravel). Screenshot disimpan di `frontend/test-results/visual-review/`,
yang diabaikan Git. Cakupan: desktop dan mobile, light dan dark mode, ikhtisar
kedua peran, daftar anggota dan editor profil, akun admin (keselarasan kartu
dan validasi kata sandi), pengelolaan akses anggota (akun aktif, undangan,
rincian dan konfirmasi tindakan), serta drop zone, antrean,
loading/error/empty/success dan konfirmasi hapus media anggota. Screenshot
merupakan bahan inspeksi manual, bukan assertion regresi pixel-perfect. Tes
functional reguler tetap dijalankan melalui `npm run test:e2e`.

Untuk memeriksa halaman Akun admin saja: `npm run test:visual -- -g "akun admin"`.
Untuk memeriksa fitur Kelola Akses Anggota saja: `npm run test:visual -- -g "kelola akses anggota"`.
