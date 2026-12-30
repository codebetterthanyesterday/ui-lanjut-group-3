# Dokumentasi API (Postman)

Folder ini berisi dokumentasi seluruh REST API backend dalam format **Postman Collection v2.1**. File di repo ini adalah sumber utama: setiap perubahan ikut di-review lewat pull request. Salinannya ada di workspace Postman tim untuk dibuka dan didemokan saat presentasi.

| File | Isi |
| ---- | --- |
| `3s-studio-api.postman_collection.json` | Semua endpoint, dikelompokkan per folder, lengkap dengan deskripsi, contoh body, contoh respons (sukses dan galat), serta script test. |
| `lokal.postman_environment.json` | Environment **3's Studio Lokal**: `base_url`, akun admin dari seeder, `page_key`, dan `token` (terisi otomatis setelah login). |

## Cara memakai

1. Jalankan backend dengan data contoh:

   ```sh
   cd backend
   php artisan migrate:fresh --seed
   php artisan storage:link
   php artisan serve --port=8001
   ```

   Jika backend jalan di port lain, ubah variabel `base_url` di environment.

2. Di aplikasi Postman: **Import** → pilih kedua file di folder ini → pilih environment **3's Studio Lokal** di pojok kanan atas.
3. Buka folder **01 Auth Admin** lalu kirim **Login**. Token Sanctum tersimpan otomatis di variabel `token` dan dipakai semua request admin.
4. Buka request mana pun untuk membaca deskripsinya, lalu lihat tab **Examples** untuk contoh respons asli dari backend.

## Menjalankan semua request sebagai test

Urutan folder sudah disusun sebagai satu alur (login, baca data publik, buat → ubah → hapus data admin, simpan draf → terbitkan konten, logout). Setiap request punya script *Tests* yang memeriksa kode status dan isi respons.

- Dari aplikasi: klik kanan koleksi → **Run collection** → **Run**.
- Dari terminal (backend harus sudah jalan):

  ```sh
  npx newman run postman/3s-studio-api.postman_collection.json -e postman/lokal.postman_environment.json
  ```

Hasil yang diharapkan: 91 request dan 163 assertion lulus tanpa galat. Jalankan dengan jeda minimal 1 menit antar-run, karena login dibatasi 10 kali per menit (galat 429). Koleksi bisa dijalankan berulang kali karena data uji yang dibuat juga dihapus lagi, urutan tidak diubah, kata sandi admin dikembalikan, gambar uji yang diunggah dihapus lagi beserta berkasnya, dan konten halaman yang diterbitkan sama dengan bawaan frontend. Riwayat revisi halaman `not-found` bertambah setiap run, tapi dibatasi 20 per halaman dan isinya tetap sama dengan bawaan.

Catatan: **Simpan pengaturan situs** mengganti seluruh pengaturan situs dengan isi contoh di body-nya. Jalankan di database lokal, bukan di data yang sudah diisi lewat CMS.

## Daftar folder

| Folder | Endpoint |
| ------ | -------- |
| 00 Sistem | `GET /ping` |
| 01 Auth Admin | `POST /admin/login`, `GET /admin/me`, `PUT /admin/profile`, `PUT /admin/password` |
| 02 Proyek (publik) | `GET /projects`, `GET /projects/{slug}` |
| 03 Anggota (publik) | `GET /members`, `GET /members/{slug}` |
| 04 Pengaturan situs | `GET /site-settings`, `PUT /admin/site-settings`, `GET /features`, `PUT /admin/features` |
| 05 Konten halaman (publik) | `GET /pages/{key}` |
| 06 Admin Proyek | `GET/POST /admin/projects`, `GET/PATCH/DELETE /admin/projects/{id}`, `PATCH /admin/projects/reorder` |
| 07 Admin Anggota | `GET/POST /admin/members`, `GET/PATCH/DELETE /admin/members/{id}`, `PATCH /admin/members/reorder` |
| 08 Admin Konten halaman | `GET /admin/pages`, `GET/PUT /admin/pages/{key}`, `POST /admin/pages/{key}/publish`, `DELETE /admin/pages/{key}/draft`, `POST/DELETE /admin/pages/{key}/schedule`, `GET /admin/pages/{key}/revisions`, `POST /admin/pages/{key}/revisions/{id}/restore` |
| 09 Pesan & Dashboard | `POST /messages`, `GET /messages/{reference}`, `GET /admin/dashboard`, `GET /admin/messages`, `GET/DELETE /admin/messages/{id}`, `PATCH /admin/messages/{id}/status`, `POST /admin/messages/{id}/reply`, `GET /admin/trash`, `POST /admin/trash/{type}/{id}/restore`, `DELETE /admin/trash/{type}/{id}` |
| 10 Admin Media | `GET/POST /admin/media` (unggah via form-data, contoh berkas di `fixtures/contoh-media.png`), `GET/PATCH/DELETE /admin/media/{id}`, `GET /admin/media/{id}/file`, `POST /admin/media/{id}/replace`, `POST /admin/media/{id}/restore`. `DELETE` pertama memindahkan ke Tempat Sampah, yang kedua menghapus permanen |
| 11 Admin Kategori | `GET/POST /admin/categories`, `PATCH/DELETE /admin/categories/{id}` (ikon dari Media, E10-07) |
| 12 Portal anggota (manual) | Autentikasi bersama, pengelolaan akun, draf, riwayat, proyek pribadi, media, unduhan dan pengajuan |
| 13 Proyek tim (manual) | `GET /member/categories`, `GET /member/colleagues`, `GET/POST /member/team-projects`, `GET/PUT/DELETE /member/team-projects/{id}`, serta `changes`, `submission`, `members`, `membership`, dan `transfer` di bawahnya; `GET /admin/project-reviews`, `POST /admin/projects/{id}/review` |
| 99 Keluar | `POST /admin/logout` |

## Mencoba portal anggota

Folder 12 memuat 32 permintaan beserta contoh respons. Runner standar melewatinya agar tidak mengirim undangan, mengubah sandi, atau menerbitkan profil. Gunakan database sementara, setel variabel environment lokal `portal_manual` ke `yes`, lalu kirim satu per satu. Hapus variabel ini setelah selesai. Jangan simpan token atau kata sandi dalam ekspor bersama.

1. Login admin melalui folder 01. Isi `portal_member` dengan ID profil tanpa akun, lalu isi `portal_email`, `portal_password` dan `portal_password_new`. Kirim undangan. Salin token dari tautan aktivasi ke `portal_invite`. Gunakan `portal_reset` untuk token pemulihan.
2. Aktivasi lalu masuk melalui folder 12. Login menyimpan `portal_token` terpisah dari token admin. Gunakan `portal_session` untuk ID sesi kedua jika menguji pencabutan sesi.
3. **Baca profil dan versi** mengisi `portal_version` dan `portal_draft`. Ulangi setelah terbit, buang atau pulihkan. Unggah gambar untuk `portal_media` dan PDF untuk `portal_cv`. Jika tanpa berkas, gunakan nilai JSON null pada kedua kolom media. Uji hapus hanya dengan berkas bebas.
4. Gunakan `portal_slug`, `portal_revision`, dan `portal_project` dari respons terkait. Pulihkan sebagai draf dan periksa profil terbit sebelum menerbitkan ulang. Buang database dan berkas uji setelah selesai.

Folder 13 memuat 25 permintaan alur proyek dan dilewati runner standar dengan cara yang sama. Siapkan dua akun anggota aktif, isi `portal_member`, `portal_token`, `portal_member_2`, `portal_token_2`, dan `team_category` (ID kategori), login admin di folder 01, lalu jalankan berurutan.

## Aturan: setiap endpoint baru wajib masuk Postman

Pull request yang menambah atau mengubah rute di `backend/routes/api.php` **wajib** memperbarui koleksi ini di pull request yang sama. Reviewer menolak PR API yang belum menyertakannya.

Langkah menambah endpoint:

1. Impor koleksi dari folder ini (jangan memakai salinan lama di Postman-mu, supaya perubahan orang lain tidak tertimpa).
2. Tambahkan request di folder yang sesuai, atau buat folder baru dengan awalan nomor (mis. `12 Admin Tag`). Rute admin cukup memakai auth **Inherit auth from parent**; rute publik pakai **No Auth**.
3. Isi minimal:
   - **Nama** dalam bahasa Indonesia yang menjelaskan tindakan (mis. *Kirim pesan kontak*).
   - **Deskripsi**: kegunaan endpoint, kolom wajib, aturan khusus, dan kode galat yang mungkin muncul.
   - **Header** `Accept: application/json` (dan `Content-Type: application/json` bila ada body).
   - **Body contoh** memakai variabel (`{{member_id}}`, dll.) bila bergantung pada request lain.
   - **Examples**: kirim request ke backend lokal, lalu **Save Response → Save as example**. Minimal satu contoh sukses dan satu contoh galat (401/404/422) bila endpoint bisa menghasilkannya.
   - **Tests**: minimal `pm.response.to.have.status(...)`. Simpan id atau slug yang dipakai request berikutnya dengan `pm.collectionVariables.set(...)`.
   - Data yang dibuat oleh request uji dihapus lagi di akhir folder, supaya koleksi tetap bisa dijalankan berulang.
4. Ekspor ulang: klik **⋯** pada koleksi → **Export** → **Collection v2.1** → timpa `postman/3s-studio-api.postman_collection.json`. Bila menambah variabel environment, ekspor juga environment ke `postman/lokal.postman_environment.json` dan kosongkan nilai `token`.
5. Jalankan perintah Newman di atas sampai semuanya lulus, lalu commit bersama perubahan backend dengan format `docs(postman): ...` atau di commit yang sama dengan endpoint-nya.
6. Tulis di deskripsi PR request mana yang ditambah atau diubah. Setelah merge, Fathin menyalin koleksi terbaru ke workspace Postman tim.
