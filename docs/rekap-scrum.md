# Rekap Scrum dan kontribusi tim

Snapshot: 22 Desember 2026 (WIB). Sumber: [GitHub Project Backlog Scrum](https://github.com/users/codebetterthanyesterday/projects/1), issue/milestone repository, 79 PR merged, dan riwayat commit pada `main`. Angka berikut adalah snapshot, bukan nilai akhir Sprint 3 atau 4.

## Kemajuan per sprint

| Sprint | Jadwal WIB | Rencana dari milestone | Item Done / item sprint | SP Done | Status ritual |
| --- | --- | --- | ---: | ---: | --- |
| 1 | 7–13 Des 2026 | Fondasi Vue/Laravel, router, API inti, komponen dan kontak | 22/22 | 83 | Catatan planning, review, retro belum ditemukan |
| 2 | 14–20 Des 2026 | Halaman publik, login admin, editor proyek, composable | 23/23 | 93 | Catatan planning, review, retro belum ditemukan |
| 3 | 21–27 Des 2026 | CMS, draf, guard, Urungkan, unit dan E2E | 30/30 | 94 | Berjalan saat snapshot; review/retro belum waktunya |
| 4 | 28 Des 2026–3 Jan 2027 | P2, rekap Scrum, latihan presentasi | 12/19 | 36 | Belum dimulai; beberapa item selesai lebih awal |

SP mengikuti kolom **Story Point** dan status **Done** pada board. Ini menunjukkan penyelesaian item yang ditugaskan ke sprint, bukan bukti bahwa ritual sprint telah berlangsung pada jadwalnya. Epic tidak dihitung sebagai tugas dalam tabel.

## Tabel kontribusi untuk slide Team

| Anggota (akun GitHub) | Tugas Done / ditugaskan | SP Done pada board | PR merged sebagai author | Commit non-merge pada `main` |
| --- | ---: | ---: | ---: | ---: |
| Fathin (`codebetterthanyesterday`) | 43/45 | 112 | 64 | 83 |
| Yudi (`Hokaino21`) | 11/12 | 38 | 5 | 5 |
| Adam (`AdamPriyatna`) | 11/12 | 39 | 7 | 7 |
| Deopatria (`deopatriap`) | 11/12 | 39 | 1 | 9 |
| Junhaikal (`JunHaikal`) | 11/12 | 39 | 1 | 1 |
| Rizki (`Rizki061005`) | 11/12 | 39 | 1 | 5 |
| **Total** | **98/105** | **306** | **79** | **110** |

**Cara membaca:** SP adalah kredit penugasan board, bukan ukuran baris kode atau kepengarangan. PR dihitung dari akun pembuka PR; commit dihitung dari identitas author pada commit non-merge dan alias Fathin digabung. PR/commit yang dibuka atau dibuat atas nama akun tertentu tidak otomatis membuktikan siapa yang mengerjakan setiap perubahan. Periksa diff dan riwayat review PR untuk klaim kontribusi individu yang lebih rinci. Tujuh tugas yang belum Done adalah #85–#91 (rekap dan slide).

## Catatan ritual yang perlu dilengkapi tim

Tim mengonfirmasi bahwa notula planning, review, dan retrospektif Sprint 1–2 belum pernah dicatat. Isi tabel berikut dari catatan rapat susulan yang benar-benar dilakukan sebelum memakai materi ini sebagai laporan ritual final. Jangan memberi tanggal lampau atau menyebutnya ritual yang sudah berlangsung bila hanya berupa rekonstruksi dari board.

| Sprint | Planning: tujuan, kapasitas, keputusan | Review: demo, hasil, penerimaan | Retro: hambatan, aksi perbaikan, PIC | Bukti (tautan/notula) |
| --- | --- | --- | --- | --- |
| 1 | Belum terdokumentasi | Belum terdokumentasi | Belum terdokumentasi | — |
| 2 | Belum terdokumentasi | Belum terdokumentasi | Belum terdokumentasi | — |
| 3 | Belum terdokumentasi | Menunggu akhir sprint | Menunggu akhir sprint | — |
| 4 | Belum dimulai | Belum dimulai | Belum dimulai | — |

Untuk tiap ritual, catat tanggal, peserta, keputusan, perubahan backlog, dan tautan ke issue atau PR terkait. Pada review, bedakan pekerjaan selesai di board dari fitur yang benar-benar didemokan; pada retro, tulis satu tindakan perbaikan yang bisa diverifikasi pada sprint berikutnya.

## Cara memperbarui snapshot

- Ambil `gh project item-list 1 --owner codebetterthanyesterday --limit 200 --format json` untuk status, sprint, SP, dan assignee.
- Ambil `gh pr list --state merged --limit 200 --json number,author,mergedAt` untuk PR merged. Hitung commit non-merge dari `git log --no-merges` pada `main` terbaru; satukan alias Git hanya setelah memeriksa identitasnya.
- Perbarui angka setelah akhir tiap sprint dan tautkan notula ritual sebenarnya. Jangan mengubah angka kontribusi hanya berdasarkan assignee tanpa melihat sumber Git.
