import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { routes } from '@/router/routes'
import ProjectsView from '../ProjectsView.vue'
import { resetPageContent } from '@/composables/usePageContent'

const PROJECTS = [
  {
    slug: 'gatra-tiket',
    title: 'Gatra Tiket',
    summary: 'Platform tiket acara komunitas.',
    category: 'Web App',
    category_slug: 'web-app',
    year: 2026,
    tone: 'blue',
    featured: true,
    stack: ['Vue 3', 'Laravel'],
    members: [{ slug: 'fathin', name: 'Fathin', tone: 'lime' }],
  },
  {
    slug: 'sehatku-design-system',
    title: 'Sehatku Design System',
    summary: 'Design system klinik kesehatan.',
    category: 'UI/UX',
    category_slug: 'ui-ux',
    year: 2025,
    tone: 'lime',
    featured: false,
    stack: ['Figma'],
    members: [{ slug: 'yudi', name: 'Yudi', tone: 'sage' }],
  },
]

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

async function mountProjects(path = '/projects') {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push(path)
  await router.isReady()
  const wrapper = mount(ProjectsView, { global: { plugins: [router] } })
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

afterEach(() => vi.unstubAllGlobals())

describe('ProjectsView', () => {
  it('menampilkan daftar kartu proyek, jumlah terbit, dan tab kategori', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: PROJECTS, meta: { total: 2 } }))
    const { wrapper } = await mountProjects()

    expect(wrapper.find('.psub').text()).toContain('2 proyek terbit')
    expect(wrapper.findAll('.works .work')).toHaveLength(2)
    expect(wrapper.findAll('[role="tab"]').map((b) => b.text())).toEqual([
      'Semua2',
      'Web App1',
      'UI/UX1',
    ])
  })

  it('memilih kategori memanggil API dengan ?category= dan mempertahankan semua tab kategori', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: PROJECTS, meta: { total: 2 } }))
      .mockResolvedValueOnce(jsonResponse(200, { data: [PROJECTS[1]], meta: { total: 1 } }))

    const { wrapper, router } = await mountProjects()

    await wrapper.findAll('[role="tab"]')[2].trigger('click')
    await flushPromises()

    expect(fetchMock.mock.calls[1][0]).toMatch(/\/projects\?category=ui-ux$/)
    expect(router.currentRoute.value.query.category).toBe('ui-ux')
    expect(wrapper.findAll('.works .work')).toHaveLength(1)
    expect(wrapper.find('.works .work h3').text()).toBe('Sehatku Design System')
    expect(wrapper.findAll('[role="tab"]')).toHaveLength(3)
  })

  it('pencarian menyaring kartu secara reaktif dan menampilkan empty state bila tak cocok', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: PROJECTS, meta: { total: 2 } }))
    const { wrapper } = await mountProjects()

    const input = wrapper.find('input[type="search"]')
    await input.setValue('Laravel')
    expect(wrapper.findAll('.works .work')).toHaveLength(1)
    expect(wrapper.find('.works .work h3').text()).toBe('Gatra Tiket')

    await input.setValue('TidakAdaSamaSekali')
    expect(wrapper.find('.works').exists()).toBe(false)
    expect(wrapper.find('[role="status"] h3').text()).toBe('Proyek tidak ditemukan')

    await wrapper.find('[role="status"] button').trigger('click')
    expect(wrapper.findAll('.works .work')).toHaveLength(2)
  })

  it('memuat filter awal dari query URL ?category=', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: [PROJECTS[0]], meta: { total: 1 } }))
    await mountProjects('/projects?category=web-app')

    expect(fetchMock.mock.calls[0][0]).toMatch(/\/projects\?category=web-app$/)
  })
})
