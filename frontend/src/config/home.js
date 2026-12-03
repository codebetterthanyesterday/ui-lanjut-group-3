// Konten statis Beranda. Data anggota dan karya tetap datang dari API.
// TODO isi dari tim: kota, tahun mulai, dan pembagian layanan (slug anggota).
export const HOME = {
  since: 2024,
  cities: ['Bandung', 'Yogyakarta', 'Malang', 'Surabaya', 'Semarang'],
  words: ['merancang', 'membangun', 'menguji', 'merawat'],
  lede: "3's Studio adalah enam mahasiswa dengan peran berbeda. Kami mengerjakan riset, desain, frontend Vue, backend Laravel, sampai pengujian.",
  stack: [
    'Vue 3',
    'Laravel',
    'Figma',
    'Composable',
    'REST API',
    'Sanctum',
    'Vitest',
    'Playwright',
    'GitHub',
  ],
  services: [
    {
      title: 'Riset & UI/UX',
      text: 'User flow, wireframe, prototype, dan design system yang siap diterjemahkan ke kode.',
      who: [],
      tags: ['Figma', 'User flow', 'Design token'],
    },
    {
      title: 'Frontend Vue',
      text: 'Komponen reusable, routing, state dengan composable, dan transisi yang halus.',
      who: [],
      tags: ['Vue 3', 'Vue Router', 'Composable'],
    },
    {
      title: 'Backend & QA',
      text: 'REST API Laravel, autentikasi Sanctum, unit test, dan end-to-end test.',
      who: [],
      tags: ['Laravel', 'Sanctum', 'Playwright'],
    },
  ],
}
