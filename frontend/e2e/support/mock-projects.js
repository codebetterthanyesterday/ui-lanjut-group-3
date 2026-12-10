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

const admin = (project) => ({ ...project, status: 'published', sort_order: project.id })

/** Layani /api/projects (publik & admin) dan berkas sampulnya. Pasang SETELAH mockApi. */
export async function mockProjects(page, projects = PROJECTS) {
  await page.route(`${MEDIA}/*`, (route) => {
    const name = new URL(route.request().url()).pathname.split('/').pop()
    if (name === 'hilang.jpg') return route.fulfill({ status: 404, body: '' })
    return route.fulfill({ path: fixture(name), contentType: 'image/jpeg' })
  })
  await page.route('**/api/projects*', (route) =>
    route.fulfill({ json: { data: projects, meta: { total: projects.length } } }),
  )
  await page.route('**/api/projects/*', (route) => {
    const slug = new URL(route.request().url()).pathname.split('/').pop()
    const project = projects.find((p) => p.slug === slug)
    return project
      ? route.fulfill({ json: { data: project } })
      : route.fulfill({ status: 404, json: { message: 'Proyek tidak ditemukan.' } })
  })
  await page.route('**/api/admin/projects*', (route) =>
    route.fulfill({ json: { data: projects.map(admin), meta: { total: projects.length } } }),
  )
  await page.route('**/api/admin/projects/*', (route) => {
    const id = Number(new URL(route.request().url()).pathname.split('/').pop())
    const project = projects.find((p) => p.id === id)
    return project
      ? route.fulfill({ json: { data: admin(project) } })
      : route.fulfill({ status: 404, json: { message: 'Proyek tidak ditemukan.' } })
  })
}
