/** Komponen penilaian tugas besar beserta bukti yang bisa ditunjukkan. step = indeks di guide.js */
export const RUBRIC = [
  { key: 'modul', title: 'Penerapan materi modul', weight: 50, tone: 'lime' },
  {
    key: 'testing',
    title: 'Testing',
    weight: 10,
    tone: 'sage',
    note: 'Hasil per 30 Desember 2026.',
    items: [
      {
        title: 'Functional test',
        proof:
          '194 test Playwright di ukuran desktop dan HP: 179 lulus, 15 dilewati karena khusus satu ukuran layar.',
        file: 'frontend/e2e',
        cmd: 'npm run test:e2e',
      },
      {
        title: 'Unit test',
        proof: '808 test Vitest di 105 berkas.',
        file: 'frontend/src/**/__tests__',
        cmd: 'npx vitest run',
      },
      {
        title: 'Tambahan: test API',
        proof: '299 test PHPUnit untuk endpoint Laravel.',
        file: 'backend/tests/Feature',
        cmd: 'php artisan test',
      },
    ],
    step: 12,
  },
  {
    key: 'presentasi',
    title: 'Presentasi',
    weight: 20,
    tone: 'blue',
    items: [
      {
        title: 'Menjelaskan penerapan tiap modul',
        proof: 'Langkah 2 sampai 8. Setiap modul dibuka di halaman yang memakainya.',
        step: 1,
      },
      {
        title: 'Bedah web',
        proof: 'Langkah 9 sampai 12, dari masuk ke panel sampai membalas pesan.',
        step: 8,
      },
      {
        title: 'Evaluasi',
        proof: 'Langkah 15: yang dipelajari di luar modul dan rencana berikutnya.',
        step: 14,
      },
      {
        title: 'Manajemen tugas dan tim',
        proof: 'Langkah 14: Scrum, board, dan pembagian epic.',
        step: 13,
      },
    ],
  },
  {
    key: 'team',
    title: 'Team',
    weight: 20,
    tone: 'ink',
    items: [
      { title: 'Tabel kontribusi', table: true },
      {
        title: 'Git',
        proof:
          'Branch per tugas, pull request dengan template, dan Playwright otomatis di setiap pull request.',
        link: 'https://github.com/codebetterthanyesterday/ui-lanjut-group-3/pulls?q=is%3Apr+is%3Amerged',
        linkText: 'Buka pull request',
      },
      {
        title: 'Jira, diganti GitHub Projects',
        proof: 'Backlog, sprint, story point, dan penanggung jawab ada di satu board.',
        link: 'https://github.com/users/codebetterthanyesterday/projects/1',
        linkText: 'Buka board',
      },
    ],
    step: 13,
  },
]

/** Snapshot 31 Desember 2026 dari docs/rekap-scrum.md: [nama, tugas selesai, ditugaskan, PR, commit] */
export const CONTRIBUTION = [
  ['Fathin', 52, 52, 87, 162],
  ['Yudi', 12, 12, 5, 5],
  ['Adam', 12, 12, 7, 7],
  ['Deopatria', 12, 12, 1, 9],
  ['Junhaikal', 12, 12, 1, 1],
  ['Rizki', 12, 12, 1, 5],
]
