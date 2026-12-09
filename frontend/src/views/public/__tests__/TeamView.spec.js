import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { routes } from '@/router/routes'
import TeamView from '../TeamView.vue'
import { resetPageContent } from '@/composables/usePageContent'

const MEMBERS = [
  {
    id: 1,
    slug: 'fathin',
    name: 'Fathin Abrar',
    role: 'Fullstack Developer',
    role_key: 'fullstack',
    tone: 'lime',
    city: 'Bandung',
    available: true,
    sort_order: 0,
    project_count: 3,
    skills: [
      { name: 'Vue.js', level: 88 },
      { name: 'Laravel', level: 82 },
    ],
  },
  {
    id: 2,
    slug: 'yudi',
    name: 'Yudi Pratama',
    role: 'UI/UX Designer',
    role_key: 'uiux',
    tone: 'blue',
    city: 'Bandung',
    available: true,
    sort_order: 1,
    project_count: 1,
    skills: [{ name: 'Figma', level: 85 }],
  },
  {
    id: 3,
    slug: 'deopatria',
    name: 'Deopatria',
    role: 'Frontend Developer',
    role_key: 'frontend',
    tone: 'sage',
    city: 'Yogyakarta',
    available: false,
    sort_order: 2,
    project_count: 4,
    skills: [{ name: 'Vue.js', level: 78 }],
  },
]

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

async function mountTeam() {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push('/team')
  await router.isReady()
  const wrapper = mount(TeamView, { global: { plugins: [router] } })
  await flushPromises()
  return { wrapper, router }
}

let fetchMock

beforeEach(() => {
  fetchMock = vi.fn()
  resetPageContent()
  // Konten halaman (CMS) dijawab terpisah agar fetchMock hanya melihat API data.
  vi.stubGlobal('fetch', (url, init) =>
    String(url).includes('/pages/')
      ? Promise.resolve(jsonResponse(404, { message: 'Tidak ditemukan' }))
      : fetchMock(url, init),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('TeamView', () => {
  it('menampilkan judul jumlah anggota, baris berurutan, status, dan tautan profil', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: MEMBERS }))
    const { wrapper } = await mountTeam()

    expect(wrapper.find('h1.ptitle').text()).toContain('Tiga')
    expect(wrapper.find('.psub').text()).toContain('2 sedang menerima proyek baru')

    const rows = wrapper.findAll('.irow')
    expect(rows).toHaveLength(3)
    expect(rows[0].find('.no').text()).toBe('01')
    expect(rows[0].attributes('href')).toBe('/team/fathin')
    expect(rows[0].text()).toContain('Menerima proyek')
    expect(rows[2].text()).toContain('Sedang penuh')
  })

  it('pencarian berdasarkan nama atau skill dan reset filter saat tidak ada hasil', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: MEMBERS }))
    const { wrapper } = await mountTeam()

    const input = wrapper.find('input[type="search"]')
    await input.setValue('Figma')
    expect(wrapper.findAll('.irow')).toHaveLength(1)
    expect(wrapper.find('.irow').text()).toContain('Yudi')

    await input.setValue('Rust')
    expect(wrapper.findAll('.irow')).toHaveLength(0)
    expect(wrapper.find('[role="status"] h3').text()).toBe('Tidak ada yang cocok')

    await wrapper.find('[role="status"] button').trigger('click')
    expect(wrapper.findAll('.irow')).toHaveLength(3)
  })

  it('filter tab peran dan pengurutan anggota bekerja bersama', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: MEMBERS }))
    const { wrapper } = await mountTeam()

    const tabs = wrapper.findAll('[role="tab"]')
    expect(tabs.map((t) => t.text())).toEqual(['Semua3', 'Frontend1', 'UI/UX1', 'Fullstack1'])

    await tabs[1].trigger('click')
    expect(wrapper.findAll('.irow')).toHaveLength(1)
    expect(wrapper.find('.irow').text()).toContain('Deopatria')

    await tabs[0].trigger('click')
    await wrapper.find('select[aria-label="Urutkan anggota"]').setValue('projects-desc')
    const names = wrapper.findAll('.irow .nm').map((n) => n.text())
    expect(names[0]).toContain('Deopatria')
  })

  it('preview melayang muncul saat hover baris dan hilang saat mouseleave', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: MEMBERS }))
    const { wrapper } = await mountTeam()

    const peek = wrapper.find('.peek')
    expect(peek.attributes('style')).toContain('opacity: 0')

    await wrapper.findAll('.irow')[0].trigger('mouseenter')
    expect(peek.attributes('style')).toContain('opacity: 1')
    expect(peek.text()).toContain('Vue.js · Laravel')
    expect(peek.text()).toContain('Bandung · 3 proyek aktif')

    await wrapper.findAll('.irow')[0].trigger('mouseleave')
    expect(peek.attributes('style')).toContain('opacity: 0')
  })
})
