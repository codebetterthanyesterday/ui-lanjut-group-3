# Portal anggota 3’s Studio

## Menyiapkan instalasi yang sudah berisi data

1. Cadangkan SQLite dan folder media. Pastikan akun lama di tabel `users` memang pengelola CMS. Migrasi memberi akun lama peran admin karena versi sebelumnya hanya mendukung admin. Akun baru mendapat peran anggota secara default.
2. Di `backend/`, jalankan `php artisan migrate`. Profil lama tetap ada dan belum terhubung ke akun. Hindari `migrate:fresh` dan menjalankan ulang seeder anggota pada data yang sudah diedit.
3. Atur `APP_URL` ke asal backend dan `VITE_API_URL` ke URL API, termasuk akhiran `/api`. Alamat pertama dalam `FRONTEND_URL` menjadi tujuan tautan aktivasi dan reset. Semua alamat dalam daftar tetap digunakan untuk CORS.
4. Jalankan Laravel dan Vite seperti di README. Dengan `MAIL_MAILER=log`, buka tautan terbaru di log Laravel secara lokal. Jangan membagikan isi log karena tautan memberikan akses akun. Untuk pengiriman nyata, konfigurasikan transport email di server dan gunakan HTTPS.

## Menghubungkan akun

Buka **Admin → Anggota → Ubah → Kelola akses anggota**. Periksa email login yang dituju sebelum menekan **Undang anggota**. Email kontak publik boleh berbeda. Tautan berlaku 24 jam dan hanya dapat digunakan sekali. Mengirim ulang mengganti tautan lama. Setelah penerima membuat kata sandi, akun terverifikasi dan dapat masuk lewat `/login`.

Admin yang juga anggota dapat memasukkan email login admin sendiri pada profilnya dan memilih **Hubungkan akun admin saya**. Satu akun hanya dapat terhubung dengan satu profil. Gunakan **Portal saya** untuk berpindah dari CMS ke portal. Akses admin tetap tersedia melalui `/admin/login`.

Di panel yang sama, admin dapat menonaktifkan atau mengaktifkan kembali akun anggota, mencabut sesi, mengirim tautan pemulihan dan melihat aktivitas. Menonaktifkan akun membatalkan sesi dan mempertahankan profil publik. Menghapus profil dari CMS menghilangkannya dari situs dan mencabut sesi anggota. Akun admin yang memiliki profil tetap dapat mengelola CMS.

## Mengelola portofolio

- **Profil saya** memuat draf terakhir atau data terbit. Perubahan valid tersimpan setelah jeda 1,2 detik. Periksa indikator penyimpanan sebelum meninggalkan editor. Gunakan tombol panah untuk mengurutkan keahlian dan pengalaman. Perubahan slug mengganti alamat publik. **Tentang** dan deskripsi pengalaman bisa diberi tebal, miring, tautan, dan daftar.
- **Media** menerima JPG, PNG, WebP dan PDF hingga 2 MB per berkas. Pilih foto, logo dan CV dari editor. Pastikan CV layak dibagikan sebelum menerbitkan. Menghapus pilihan CV menghentikan unduhan publik setelah publikasi. Berkas yang dipakai profil, draf atau revisi tetap disimpan.
- **Pratinjau** memperlihatkan versi yang tersimpan dengan pilihan layar penuh atau bingkai ponsel. **Terbitkan** memperbarui profil publik dan menyimpan versi sebelumnya ke **Riwayat**. Pemulihan mengganti draf. Tinjau dan terbitkan lagi jika sudah sesuai.
- **Proyek** langsung menyimpan kontribusi, visibilitas di profil, unggulan pribadi dan urutan. Pengaturan ini ada di bagian **Tampilan di profil** pada halaman **Proyek saya**, di bawah daftar semua proyek dengan statusnya.
- **Akun** menyediakan penggantian sandi dan pencabutan sesi lain. Gunakan **Lupa kata sandi** pada halaman login jika diperlukan. Tautan reset bawaan berlaku 60 menit.

## Proses bisnis proyek

Setiap proyek baru punya satu ketua. Proyek lama tetap dikelola admin sampai admin menunjuk ketuanya di bagian **Tim** pada editor proyek (`lead_member_id`).

| Peran | Boleh |
| --- | --- |
| Ketua | Mengubah isi, gambar, dan tim; mengajukan, menarik pengajuan, meminta pengarsipan; menghapus draf yang belum pernah terbit; menawarkan jabatan ketua |
| Kontributor | Membaca draf, menjawab undangan, mengatur kontribusi dan tampilannya di profil sendiri, keluar dari proyek |
| Admin | Semua tindakan lewat `/api/admin/projects` tanpa tinjauan, termasuk mengganti ketua |

- Draf diubah langsung. Perubahan ketua atas proyek terbit disimpan di `projects.draft` dan baru menggantikan versi terbit setelah disetujui.
- Isi terkunci bagi ketua selama pengajuan menunggu. Admin menyetujui atau mengembalikan dengan catatan. Admin yang langsung menerbitkan atau mengarsipkan proyek sekaligus menyelesaikan pengajuannya.
- Setiap perubahan isi menaikkan `version`. Versi terbit sebelumnya disimpan di `project_revisions`. Ketua wajib mengirim `version` dan `draft_version`; admin boleh mengirim `version`.
- Kontributor yang diundang ketua atau ditambahkan admin berstatus `invited`. Namanya tampil publik hanya setelah `accepted`. Admin bisa menambahkan anggota tanpa akun; karena tidak bisa menjawab, statusnya langsung `accepted`. Ketua hanya bisa mengundang anggota yang punya akun. Kontributor yang sudah tercantum sebelum aturan ini tidak perlu menjawab.
- Ketua yang ditunjuk admin berlaku langsung. Serah terima dari ketua berlaku setelah penggantinya setuju, dan ketua baru bisa keluar setelah itu.
- Perubahan tim, kontribusi, dan tampilan di profil berlaku langsung tanpa tinjauan.

### Langkah di panel

1. Anggota membuka **Proyek saya → Proyek baru**. Judul cukup untuk menyimpan draf. Ringkasan, cerita, kategori, tahun, dan kontribusi ketua wajib sebelum **Ajukan**. **Pakai kerangka** mengisi cerita dengan empat judul; cerita yang baru berisi judul belum bisa diajukan.
2. Admin membuka pengajuan dari bagian **Menunggu tinjauan** di **Admin → Proyek**, lalu menyetujui atau mengembalikannya dengan catatan. Untuk proyek terbit, isi lama dan baru ditampilkan untuk tiap kolom yang berubah. Cerita tampil berformat; bila tampilannya sama dan hanya Markdown-nya yang berbeda, ada keterangannya. Jumlah pengajuan yang menunggu tampil di **Ikhtisar**.
3. Selama ditinjau, ketua hanya bisa membaca atau menarik pengajuan. Ketua meminta proyek terbit ditarik lewat menu titik tiga di editor.
4. Ketua mengelola tim di bagian **Tim** pada editor: mengundang, membatalkan undangan, mengeluarkan kontributor, dan **Jadikan ketua**. Selama ditinjau, bagian ini tetap tersedia di bawah pratinjau.
5. Undangan dan tawaran ketua tampil di **Ikhtisar** dan di urutan teratas **Proyek saya**. Kontributor menjawab, mengoreksi kontribusinya, dan keluar dari halaman proyek itu.

Editor proyek admin mengirim `version`. Bila proyek berubah sejak editor dibuka, admin memilih memakai versi terbaru atau menimpanya. Editor juga memberi tahu bila ketua punya perubahan yang belum disetujui. Tim dan ketua hanya dikirim bila diubah, supaya perubahan dari anggota tidak tertimpa. `team_version` mendeteksi susunan tim atau kontribusi yang berubah; undangan yang diterima tidak dihitung sebagai perubahan.

Migrasi `convert_project_proposals` mengubah usulan lama yang masih menunggu menjadi proyek berstatus ditinjau dengan pengusul sebagai ketua. Ringkasan usulan menjadi cerita proyek. Admin perlu mengembalikannya supaya ketua melengkapi isian lain. Usulan yang sudah dijawab tetap terbaca sebagai riwayat.

Aturan akses ada di `ProjectPolicy`, sedangkan penerbitan dan riwayat ada di `ProjectWorkflow`. Uji dengan `php vendor/bin/phpunit --filter TeamProjectTest`.

## Kontrak dan pengujian

Rute ada di `backend/routes/portal.php`. Sanctum memeriksa token. Middleware `PortalAccess` memeriksa status akun, peran dan hubungan profil. Endpoint `/api/member/*` menentukan anggota dari akun aktif. Kebijakan penghapusan media memeriksa pemilik. Berkas baru disimpan pada disk lokal privat. URL pratinjau bertanda tangan berlaku satu jam. Gambar terbit dan unduhan CV tersedia lewat rute publik.

Baca `GET /api/member/profile` untuk memperoleh `version` dan `draft_version`. Kirim kedua nilai pada simpan, terbit, buang dan pulihkan. Simpan draf memakai objek `profile` dan mengembalikan `draft_version` berikutnya. Pada HTTP 409, muat ulang dan bandingkan dengan profil publik. Persetujuan memakai kembali draf yang lebih lama mengirim `rebase` setelah pengguna mengonfirmasi. Perubahan admin melalui editor juga mengirim versi profil. Klien admin lama yang tidak mengirim versi tidak mendapat pemeriksaan ini.

Jalankan `php vendor/bin/phpunit --filter PortalTest` dari backend. Dari frontend jalankan `npm run test:unit -- --run` dan `npm run test:e2e -- portal.spec.js`. Untuk uji integrasi, gunakan database sementara dan dua akun, lalu coba membuka CMS dari sesi anggota dan coba menerbitkan draf setelah admin mengedit profil yang sama. Lihat [panduan Postman](../postman/README.md) untuk contoh permintaan.
