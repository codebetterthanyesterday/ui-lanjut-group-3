# Rekap Scrum dan kontribusi tim

Snapshot: 31 Desember 2026 (WIB). Sumber: issue dan milestone repository, [GitHub Project Backlog Scrum](https://github.com/users/codebetterthanyesterday/projects/1), 102 PR merged, dan riwayat commit pada `main` (4f22f4c).

## Kemajuan per sprint

| Sprint | Jadwal WIB | Isi | Tugas selesai / total | SP selesai |
| --- | --- | --- | ---: | ---: |
| 1 | 7–13 Des 2026 | Fondasi Vue dan Laravel, router, API inti, komponen dasar, form kontak | 22/22 | 83 |
| 2 | 14–20 Des 2026 | Halaman publik, login admin, editor proyek, composable | 23/23 | 93 |
| 3 | 21–27 Des 2026 | CMS, draf, guard, Urungkan, unit test dan E2E | 32/32 | 107 |
| 4 | 28 Des 2026–3 Jan 2027 | Media, richtext, mode presentasi, slide | 35/35 | 106 |
| **Total** | | | **112/112** | **389** |

Sprint mengikuti milestone pada issue, bukan tanggal pengerjaannya. Banyak tugas selesai lebih awal dari jadwal sprint. Epic dan #191 (portal anggota, tanpa penanggung jawab dan SP) tidak dihitung. Tugas #85 (rekap ritual) dibatalkan, jadi juga tidak dihitung.

## Tabel kontribusi untuk slide Team

| Anggota (akun GitHub) | Tugas selesai / ditugaskan | SP selesai | PR merged sebagai author | Commit non-merge pada `main` |
| --- | ---: | ---: | ---: | ---: |
| Fathin (`codebetterthanyesterday`) | 52/52 | 180 | 87 | 162 |
| Yudi (`Hokaino21`) | 12/12 | 40 | 5 | 5 |
| Adam (`AdamPriyatna`) | 12/12 | 41 | 7 | 7 |
| Deopatria (`deopatriap`) | 12/12 | 41 | 1 | 9 |
| Junhaikal (`JunHaikal`) | 12/12 | 41 | 1 | 1 |
| Rizki (`Rizki061005`) | 12/12 | 46 | 1 | 5 |
| **Total** | **112/112** | **389** | **102** | **189** |

**Cara membaca:** SP adalah kredit penugasan issue, bukan ukuran baris kode atau kepengarangan. Sebagian tugas halaman publik yang ditugaskan ke Yudi, serta slide anggota lain (#88–#91), dikerjakan Fathin. PR dihitung dari akun pembuka PR, dan commit dari identitas author dengan alias Fathin digabung. SP #138 tidak punya label di GitHub, jadi nilainya (2) diambil dari spreadsheet backlog.

## Temuan untuk evaluasi

- Tidak ada review tertulis di GitHub pada 102 PR yang sudah di-merge, padahal CONTRIBUTING.md meminta satu reviewer.
- Ukuran PR berbeda jauh: sebagian anggota menggabungkan seluruh pekerjaannya dalam satu PR.
- Notula planning, review, dan retrospektif tidak dicatat sejak awal.

## Cara memperbarui snapshot

- Ambil `gh project item-list 1 --owner codebetterthanyesterday --limit 200 --format json` untuk status, sprint, SP, dan assignee.
- Ambil `gh pr list --state merged --limit 200 --json number,author,mergedAt` untuk PR merged. Hitung commit non-merge dari `git log --no-merges` pada `main` terbaru; satukan alias Git hanya setelah memeriksa identitasnya.
- Perbarui angka setelah akhir tiap sprint. Jangan mengubah angka kontribusi hanya berdasarkan assignee tanpa melihat sumber Git.
