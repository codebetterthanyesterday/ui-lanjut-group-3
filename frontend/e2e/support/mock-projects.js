// Proyek tiruan untuk functional test (E10-01). Sebagian punya sampul dari Media, sebagian
// tidak, supaya kartu dengan sampul dan placeholder (ProjectArt) sama-sama teruji.
// Gambar sampul dilayani dari e2e/fixtures lewat page.route, jadi backend tidak perlu jalan.
import { fileURLToPath } from 'node:url'

const MEDIA = 'http://localhost:8000/storage/media/2026/12'
const fixture = (name) => fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url))

const member = {
  slug: 'fathin',
  name: 'Fathin',
  role: 'Fullstack',
  tone: 'lime',
  photo: { id: 21, url: `${MEDIA}/foto-fathin.jpg`, alt: 'Potret Fathin', width: 600, height: 720 },
}

export const PROJECTS = [
  {
    id: 1,
    slug: 'gatra-dasbor',
    title: 'Gatra Dasbor',
    summary: 'Dasbor penjualan untuk UMKM dengan grafik harian.',
    category: 'Web App',
    category_slug: 'web-app',
    // Ikon kategori (E10-07); Mobile & UI/UX tanpa ikon -> huruf awal.
    category_icon: {
      id: 61,
      url: `${MEDIA}/logo-gatra.png`,
      alt: 'Web App',
      width: 256,
      height: 256,
    },
    year: 2026,
    tone: 'blue',
    featured: true,
    stack: ['Vue 3', 'Laravel'],
    highlights: [],
    members: [member],
    cover: {
      id: 11,
      url: `${MEDIA}/sampul-dasbor.jpg`,
      alt: 'Dasbor Gatra dengan grafik penjualan',
      width: 800,
      height: 600,
    },
    cover_media_id: 11,
    // Galeri (E10-03): satu tanpa keterangan, satu berkasnya hilang (404).
    gallery: [
      {
        id: 31,
        url: `${MEDIA}/galeri-masuk.jpg`,
        alt: 'Halaman masuk Gatra',
        width: 800,
        height: 600,
        caption: 'Halaman masuk dengan validasi per kolom',
      },
      {
        id: 32,
        url: `${MEDIA}/galeri-laporan.jpg`,
        alt: 'Laporan penjualan',
        width: 800,
        height: 600,
        caption: null,
      },
      {
        id: 33,
        url: `${MEDIA}/hilang.jpg`,
        alt: 'Berkas hilang',
        width: 800,
        height: 600,
        caption: 'Berkas ini sudah tidak ada',
      },
      {
        id: 11,
        url: `${MEDIA}/sampul-dasbor.jpg`,
        alt: 'Dasbor Gatra',
        width: 800,
        height: 600,
        caption: 'Dasbor penjualan harian',
      },
    ],
  },
  {
    id: 2,
    slug: 'kopi-kita',
    title: 'Kopi Kita',
    summary: 'Aplikasi pesan kopi untuk kedai lokal.',
    category: 'Mobile',
    category_slug: 'mobile',
    year: 2025,
    tone: 'sage',
    featured: false,
    stack: ['Figma', 'Vue 3'],
    highlights: [],
    members: [member],
    cover: null,
    cover_media_id: null,
  },
  {
    id: 3,
    slug: 'pasar-tani',
    title: 'Pasar Tani',
    summary: 'Marketplace hasil panen langsung dari petani.',
    category: 'Mobile',
    category_slug: 'mobile',
    year: 2025,
    tone: 'lime',
    featured: false,
    stack: ['Laravel', 'REST API'],
    highlights: [],
    members: [member],
    cover: {
      id: 12,
      url: `${MEDIA}/sampul-aplikasi.jpg`,
      alt: '',
      width: 800,
      height: 600,
    },
    cover_media_id: 12,
  },
  {
    id: 4,
    slug: 'sampul-rusak',
    title: 'Sampul Rusak',
    summary: 'Berkas sampulnya sudah hilang dari server.',
    category: 'UI/UX',
    category_slug: 'ui-ux',
    year: 2024,
    tone: 'lime',
    featured: false,
    stack: ['Figma'],
    highlights: [],
    members: [member],
    cover: { id: 13, url: `${MEDIA}/hilang.jpg`, alt: 'Sampul hilang', width: 800, height: 600 },
    cover_media_id: 13,
  },
]

const admin = (project) => ({
  ...project,
  gallery: project.gallery ?? [],
  status: 'published',
  sort_order: project.id,
})
// Daftar (publik & admin) tidak membawa galeri, sama seperti API (supaya ringan).
const listItem = (project) => {
  const { gallery: _gallery, ...rest } = project
  return rest
}

/** Layani /api/projects (publik & admin) dan berkas sampulnya. Pasang SETELAH mockApi. */
export async function mockProjects(page, projects = PROJECTS) {
  await page.route(`${MEDIA}/*`, (route) => {
    const name = new URL(route.request().url()).pathname.split('/').pop()
    if (name === 'hilang.jpg') return route.fulfill({ status: 404, body: '' })
    const contentType = name.endsWith('.png') ? 'image/png' : 'image/jpeg'
    return route.fulfill({ path: fixture(name), contentType })
  })
  await page.route('**/api/projects*', (route) =>
    route.fulfill({ json: { data: projects.map(listItem), meta: { total: projects.length } } }),
  )
  await page.route('**/api/projects/*', (route) => {
    const slug = new URL(route.request().url()).pathname.split('/').pop()
    const project = projects.find((p) => p.slug === slug)
    return project
      ? route.fulfill({ json: { data: { gallery: [], ...project } } })
      : route.fulfill({ status: 404, json: { message: 'Proyek tidak ditemukan.' } })
  })
  await page.route('**/api/admin/projects*', (route) =>
    route.fulfill({
      json: { data: projects.map((p) => listItem(admin(p))), meta: { total: projects.length } },
    }),
  )
  await page.route('**/api/admin/projects/*', (route) => {
    const id = Number(new URL(route.request().url()).pathname.split('/').pop())
    const project = projects.find((p) => p.id === id)
    return project
      ? route.fulfill({ json: { data: admin(project) } })
      : route.fulfill({ status: 404, json: { message: 'Proyek tidak ditemukan.' } })
  })
}
