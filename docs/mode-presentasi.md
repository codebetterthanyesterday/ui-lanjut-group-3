# Mode presentasi

Panel di samping halaman untuk membantu demo tugas besar. Isinya tiga tab: **Panduan** (15 langkah demo), **Penilaian** (komponen nilai dan buktinya), dan **Peta modul** (34 penerapan materi Modul 0 sampai 6). Label "Modul N" juga menempel di elemen halaman yang memakainya.

## Menyalakan

1. Masuk sebagai admin, buka menu akun lalu **Pengaturan** (`/admin/settings`), dan aktifkan **Mode presentasi**. Bawaannya nonaktif.
2. Tombol **Presentasi** muncul di header situs dan di menu panel. Klik tombol itu atau tekan **Shift+P** untuk membuka dan menutup panel.
3. Setelah selesai, nonaktifkan lagi di Pengaturan. Tombol dan panelnya hilang untuk semua orang.

Pengaturan tersimpan di server (tabel `features`), sedangkan langkah terakhir dan pilihan tab diingat di masing-masing perangkat.

## Mengubah isi

| Yang diubah | File di `frontend/src/components/presentation/data/` |
| ----------- | ---------------------------------------------------- |
| Langkah, pembicara, durasi, dan naskah | `guide.js` |
| Materi modul, file, dan elemen yang ditandai | `modules.js` |
| Komponen nilai, jumlah test, dan tabel kontribusi | `rubric.js` |

Angka di `rubric.js` ditulis manual. Perbarui bersama tanggalnya sebelum presentasi. `presentation-data.spec.js` memastikan setiap file dan rute yang disebut benar-benar ada.

## Simulasi API

Langkah 8 menyediakan pilihan Normal, Lambat, Gagal, dan Kosong untuk halaman Tim, jadi server Laravel tidak perlu dimatikan. Simulasinya hanya berlaku di halaman Tim selama mode presentasi aktif, dan hanya untuk pembacaan data publik (`useApiSimulator.js`).
