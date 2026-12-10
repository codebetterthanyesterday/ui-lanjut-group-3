// Anggota tiruan untuk functional test (E10-02): sebagian punya foto dari Media, sebagian
// tidak, dan satu fotonya hilang (404) supaya placeholder avatar inisial ikut teruji.
// Berkas foto dilayani dari e2e/fixtures lewat page.route.
import { fileURLToPath } from 'node:url'

const MEDIA = 'http://localhost:8000/storage/media/2026/12'
const fixture = (name) => fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url))
const photo = (id, file, alt) => ({ id, url: `${MEDIA}/${file}`, alt, width: 600, height: 720 })

const base = (extra) => ({
  bio: 'Senang merapikan detail kecil.',
  about: 'Bekerja dari riset sampai rilis.',
  city: 'Bandung',
  available: true,
  skills: [{ name: 'Vue 3', level: 85 }],
  socials: {},
  experiences: [],
  projects: [],
  project_count: 0,
  ...extra,
})

export const MEMBERS = [
  base({
    id: 1,
    slug: 'fathin',
    name: 'Fathin Abrar',
    role: 'Fullstack Developer',
    role_key: 'fullstack',
    tone: 'lime',
    photo_media_id: 21,
    photo: photo(21, 'foto-fathin.jpg', 'Potret Fathin Abrar'),
    // Logo organisasi (E10-06): ada logo, tanpa logo, dan logo yang berkasnya hilang.
    experiences: [
      {
        id: 1,
        period: '2026 - kini',
        title: 'Fullstack Developer',
        org: 'Gatra Studio',
        description: 'Membangun dasbor penjualan.',
        logo_media_id: 51,
        logo: {
          id: 51,
          url: `${MEDIA}/logo-gatra.png`,
          alt: 'Logo Gatra Studio',
          width: 256,
          height: 256,
        },
      },
      {
        id: 2,
        period: '2025',
        title: 'Asisten Praktikum',
        org: 'Lab RPL',
        description: null,
        logo_media_id: null,
        logo: null,
      },
      {
        id: 3,
        period: '2024',
        title: 'Magang Frontend',
        org: 'Kopi Kita Digital',
        description: null,
        logo_media_id: 53,
        logo: {
          id: 53,
          url: `${MEDIA}/hilang.jpg`,
          alt: 'Logo Kopi Kita',
          width: 256,
          height: 256,
        },
      },
    ],
  }),
  base({
    id: 2,
    slug: 'yudi',
    name: 'Yudi Pratama',
    role: 'UI Designer',
    role_key: 'uiux',
    tone: 'blue',
    photo_media_id: 22,
    photo: photo(22, 'foto-yudi.jpg', ''),
  }),
  base({
    id: 3,
    slug: 'junhaikal',
    name: 'Junhaikal',
    role: 'Backend Developer',
    role_key: 'backend',
    tone: 'sage',
    photo_media_id: null,
    photo: null,
  }),
  base({
    id: 4,
    slug: 'adam',
    name: 'Adam Priyatna',
    role: 'QA Engineer',
    role_key: 'qa',
    tone: 'lime',
    available: false,
    photo_media_id: 24,
    photo: photo(24, 'hilang.jpg', 'Foto Adam'),
  }),
]

/** Layani /api/members (publik & admin) dan berkas fotonya. Pasang SETELAH mockApi. */
export async function mockMembers(page, members = MEMBERS) {
  await page.route(`${MEDIA}/*`, (route) => {
    const name = new URL(route.request().url()).pathname.split('/').pop()
    if (name === 'hilang.jpg') return route.fulfill({ status: 404, body: '' })
    const contentType = name.endsWith('.png') ? 'image/png' : 'image/jpeg'
    return route.fulfill({ path: fixture(name), contentType })
  })
  await page.route('**/api/members', (route) => route.fulfill({ json: { data: members } }))
  await page.route('**/api/members/*', (route) => {
    const slug = new URL(route.request().url()).pathname.split('/').pop()
    const member = members.find((m) => m.slug === slug)
    return member
      ? route.fulfill({ json: { data: member } })
      : route.fulfill({ status: 404, json: { message: 'Anggota tidak ditemukan.' } })
  })
  await page.route('**/api/admin/members', (route) => route.fulfill({ json: { data: members } }))
  await page.route('**/api/admin/members/*', (route) => {
    const id = Number(new URL(route.request().url()).pathname.split('/').pop())
    const member = members.find((m) => m.id === id)
    return member
      ? route.fulfill({ json: { data: member } })
      : route.fulfill({ status: 404, json: { message: 'Anggota tidak ditemukan.' } })
  })
}
