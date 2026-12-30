# Rekap Scrum dan kontribusi tim

Snapshot: 31 Desember 2026 (WIB). Sumber: issue dan milestone repository, [GitHub Project Backlog Scrum](https://github.com/users/codebetterthanyesterday/projects/1), 100 PR merged, dan riwayat commit pada `main` (6d1dbdd). Sprint 4 berakhir 3 Januari 2027, jadi baris Sprint 4 masih bisa berubah.

## Kemajuan per sprint

| Sprint | Jadwal WIB | Isi | Tugas selesai / total | SP selesai |
| --- | --- | --- | ---: | ---: |
| 1 | 7–13 Des 2026 | Fondasi Vue dan Laravel, router, API inti, komponen dasar, form kontak | 22/22 | 83 |
| 2 | 14–20 Des 2026 | Halaman publik, login admin, editor proyek, composable | 23/23 | 93 |
| 3 | 21–27 Des 2026 | CMS, draf, guard, Urungkan, unit test dan E2E | 32/32 | 107 |
| 4 | 28 Des 2026–3 Jan 2027 | Media, richtext, mode presentasi, rekap, slide | 29/36 | 94 |
| **Total** | | | **106/113** | **377** |

Sprint mengikuti milestone pada issue, bukan tanggal pengerjaannya. Banyak tugas selesai lebih awal dari jadwal sprint. Epic dan #191 (portal anggota, tanpa penanggung jawab dan SP) tidak dihitung. Tujuh tugas yang belum selesai pada tanggal ini adalah #85–#91 (rekap dan slide).

## Tabel kontribusi untuk slide Team

| Anggota (akun GitHub) | Tugas selesai / ditugaskan | SP selesai | PR merged sebagai author | Commit non-merge pada `main` |
| --- | ---: | ---: | ---: | ---: |
| Fathin (`codebetterthanyesterday`) | 51/53 | 178 | 85 | 153 |
| Yudi (`Hokaino21`) | 11/12 | 38 | 5 | 5 |
| Adam (`AdamPriyatna`) | 11/12 | 39 | 7 | 7 |
| Deopatria (`deopatriap`) | 11/12 | 39 | 1 | 9 |
| Junhaikal (`JunHaikal`) | 11/12 | 39 | 1 | 1 |
| Rizki (`Rizki061005`) | 11/12 | 44 | 1 | 5 |
| **Total** | **106/113** | **377** | **100** | **180** |

**Cara membaca:** SP adalah kredit penugasan issue, bukan ukuran baris kode atau kepengarangan. Sebagian tugas halaman publik yang ditugaskan ke Yudi dikerjakan Fathin. PR dihitung dari akun pembuka PR, dan commit dari identitas author dengan alias Fathin digabung. SP #138 tidak punya label di GitHub, jadi nilainya (2) diambil dari spreadsheet backlog.

## Temuan untuk evaluasi

- Tidak ada review tertulis di GitHub pada 100 PR yang sudah di-merge, padahal CONTRIBUTING.md meminta satu reviewer.
- Ukuran PR berbeda jauh: sebagian anggota menggabungkan seluruh pekerjaannya dalam satu PR.
- Notula planning, review, dan retrospektif tidak dicatat sejak awal (lihat di bawah).

## Catatan ritual yang perlu dilengkapi tim

Tim mengonfirmasi bahwa notula planning, review, dan retrospektif Sprint 1–2 belum pernah dicatat. Notula Sprint 3–4 juga belum ditemukan di repository. Isi tabel berikut dari catatan rapat susulan yang benar-benar dilakukan sebelum memakai materi ini sebagai laporan ritual final. Jangan memberi tanggal lampau atau menyebutnya ritual yang sudah berlangsung bila hanya berupa rekonstruksi dari board.

| Sprint | Planning: tujuan, kapasitas, keputusan | Review: demo, hasil, penerimaan | Retro: hambatan, aksi perbaikan, PIC | Bukti (tautan/notula) |
| --- | --- | --- | --- | --- |
| 1 | Belum terdokumentasi | Belum terdokumentasi | Belum terdokumentasi | — |
| 2 | Belum terdokumentasi | Belum terdokumentasi | Belum terdokumentasi | — |
| 3 | Belum terdokumentasi | Belum terdokumentasi | Belum terdokumentasi | — |
| 4 | Belum terdokumentasi | Menunggu akhir sprint | Menunggu akhir sprint | — |

Untuk tiap ritual, catat tanggal, peserta, keputusan, perubahan backlog, dan tautan ke issue atau PR terkait. Pada review, bedakan pekerjaan selesai di board dari fitur yang benar-benar didemokan; pada retro, tulis satu tindakan perbaikan yang bisa diverifikasi pada sprint berikutnya.

## Cara memperbarui snapshot

- Ambil `gh project item-list 1 --owner codebetterthanyesterday --limit 200 --format json` untuk status, sprint, SP, dan assignee.
- Ambil `gh pr list --state merged --limit 200 --json number,author,mergedAt` untuk PR merged. Hitung commit non-merge dari `git log --no-merges` pada `main` terbaru; satukan alias Git hanya setelah memeriksa identitasnya.
- Perbarui angka setelah akhir tiap sprint dan tautkan notula ritual sebenarnya. Jangan mengubah angka kontribusi hanya berdasarkan assignee tanpa melihat sumber Git.
