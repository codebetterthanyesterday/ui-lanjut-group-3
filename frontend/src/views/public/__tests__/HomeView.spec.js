import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { routes } from '@/router/routes'
import HomeView from '../HomeView.vue'
import { resetProjectCount } from '@/composables/useProjects'
import { resetPageContent } from '@/composables/usePageContent'

const MEMBERS = [
  {
    slug: 'fathin',
    name: 'Fathin Abrar',
    role: 'Frontend',
    tone: 'blue',
    available: true,
    skills: ['Vue'],
  },
  {
    slug: 'yudi',
    name: 'Yudi Pratama',
    role: 'UI Designer',
    tone: 'sage',
    available: false,
    skills: [],
  },
]
const PROJECTS = [
  {
    slug: 'kasir',
    title: 'Aplikasi Kasir',
    category: 'Mobile',
    year: 2026,
    tone: 'lime',
    summary: 'POS',
  },
  {
    slug: 'banjir',
    title: 'Pantau Banjir',
    category: 'Web App',
    year: 2026,
    tone: 'sage',
    summary: 'Dashboard',
  },
]

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

let fetchMock

function respond({
  page = [200, { data: { key: 'home', content: {} } }],
  members = [200, { data: MEMBERS }],
  projects = [200, { data: PROJECTS }],
} = {}) {
  fetchMock.mockImplementation((url) => {
    if (String(url).includes('/pages/')) return Promise.resolve(json(...page))
    const [status, body] = String(url).includes('/members') ? members : projects
    return Promise.resolve(json(status, body))
  })
}

async function mountHome() {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push('/')
  await router.isReady()
  return mount(HomeView, { global: { plugins: [router] } })
}

beforeEach(() => {
  resetProjectCount()
  resetPageContent()
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => vi.unstubAllGlobals())

describe('HomeView', () => {
  it('hero: judul dengan kata berganti dan CTA ke Karya & Kontak', async () => {
    respond()
    const wrapper = await mountHome()

    expect(wrapper.find('h1.mega').text()).toContain('produk digital')
    const ctas = wrapper.findAll('.ctas a').map((a) => a.attributes('href'))
    expect(ctas).toEqual(['/projects', '/contact'])
  })

  it('menampilkan pengantar hero dari konten terbit', async () => {
    respond({
      page: [200, { data: { key: 'home', content: { hero: { lede: 'Kenali karya tim kami.' } } } }],
    })
    const wrapper = await mountHome()
    await flushPromises()

    expect(wrapper.text()).toContain('Kenali karya tim kami.')
    wrapper.unmount()
  })

  it('semua seksi Beranda mengikuti konten terbit CMS', async () => {
    const content = {
      hero: {
        title_lead: 'Tim',
        words: ['menulis'],
        title_thin: 'aplikasi web',
        title_tail: 'yang rapi.',
        cities: ['Depok'],
        since: 2023,
        primary_cta: 'Jelajahi karya',
        secondary_cta: 'Sapa kami',
      },
      stack: { items: ['Nuxt', 'Go'] },
      featured: { title: 'Proyek', title_thin: 'unggulan', note: '', cta: 'Lihat semuanya' },
      services: {
        title: 'Keahlian',
        title_thin: 'kami',
        subtitle: 'Dua bidang utama.',
        items: [{ title: 'Desain', text: 'Riset.', who: ['yudi', 'hilang'], tags: ['Figma'] }],
      },
      contact_cta: {
        kicker: 'Siap?',
        title: 'Mari',
        title_thin: 'mulai.',
        text: 'Tulis.',
        button: 'Kirim',
      },
    }
    respond({ page: [200, { data: { key: 'home', content } }] })
    const wrapper = await mountHome()
    await flushPromises()

    const hero = wrapper.find('h1.mega').text()
    expect(hero).toContain('Tim')
    expect(hero).toContain('menulis')
    expect(hero).toContain('aplikasi web yang rapi.')
    expect(wrapper.find('.meta-row').text()).toContain('Depok')
    expect(wrapper.find('.meta-row').text()).toContain('Sejak 2023')
    expect(wrapper.findAll('.ctas a').map((a) => a.text())).toEqual(['Jelajahi karya', 'Sapa kami'])
    expect(wrapper.find('.marquee').text()).toBe('NuxtGoNuxtGo')
    expect(wrapper.find('.sec-t h2').text()).toBe('Proyekunggulan')
    // String kosong menyembunyikan catatan; null berarti kembali ke bawaan.
    expect(wrapper.find('.sec-t .note').exists()).toBe(false)
    expect(wrapper.find('.biglink').text()).toContain('Lihat semuanya')

    const services = wrapper.find('.services')
    expect(services.find('h2').text()).toBe('Keahliankami')
    expect(services.findAll('.svc h3').map((h) => h.text())).toEqual(['Desain'])
    // Pengampu = anggota yang slug-nya ada; slug yang sudah dihapus dilewati.
    expect(services.findAll('.svc .avs > *')).toHaveLength(1)

    const cta = wrapper.find('.cta')
    expect(cta.find('.k').text()).toBe('Siap?')
    expect(cta.find('h2').text()).toBe('Marimulai.')
    expect(cta.find('.btn-look').text()).toBe('Kirim')
    wrapper.unmount()
  })

  it('mengambil karya pilihan dengan ?featured=1', async () => {
    respond()
    await mountHome()
    const urls = fetchMock.mock.calls.map(([url]) => String(url))

    expect(urls.some((u) => u.includes('/projects') && u.includes('featured=1'))).toBe(true)
    expect(urls.some((u) => u.endsWith('/members'))).toBe(true)
  })

  it('loading: skeleton tampil sebelum data datang', async () => {
    respond()
    const wrapper = await mountHome()
    expect(wrapper.findAll('[aria-busy="true"]').length).toBeGreaterThanOrEqual(2)
  })

  it('sukses: pita anggota, jumlah tersedia, dan kartu karya dari API', async () => {
    respond()
    const wrapper = await mountHome()
    await flushPromises()

    expect(wrapper.findAll('.band')).toHaveLength(2)
    expect(wrapper.find('.meta-row b').text()).toBe('1 dari 2')
    expect(wrapper.findAll('.stack-card h3').map((h) => h.text())).toEqual([
      'Aplikasi Kasir',
      'Pantau Banjir',
    ])
    expect(wrapper.find('.biglink').text()).toBe('Semua karya (2)')
  })

  it('kosong: empty state karya pilihan', async () => {
    respond({ projects: [200, { data: [] }] })
    const wrapper = await mountHome()
    await flushPromises()

    expect(wrapper.text()).toContain('Belum ada karya pilihan')
  })

  it('error: pesan gagal dan Coba lagi memanggil API ulang', async () => {
    respond({ projects: [500, { message: 'Server error' }] })
    const wrapper = await mountHome()
    await flushPromises()
    expect(wrapper.text()).toContain('Gagal memuat karya')

    respond()
    await wrapper.find('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.stack-card')).toHaveLength(2)
  })
})
