import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { routes } from '@/router/routes'
import { installDocumentTitle } from '@/router/title'
import ProjectDetailView from '../ProjectDetailView.vue'
import { resetBreadcrumbLabel } from '@/composables/useBreadcrumb'
import { resetPageContent } from '@/composables/usePageContent'

const DETAIL = {
  slug: 'gatra-tiket',
  title: 'Gatra Tiket',
  summary: 'Platform tiket acara komunitas.',
  body: 'Gatra membantu komunitas menjual tiket tanpa ribet.',
  category: 'Web App',
  category_slug: 'web-app',
  year: 2026,
  client: 'Komunitas Musik Bandung',
  tone: 'blue',
  featured: true,
  highlights: ['Alur beli tiket 3 langkah', 'Dashboard panitia'],
  stack: ['Vue 3', 'Laravel'],
  members: [
    {
      slug: 'fathin',
      name: 'Fathin Abrar',
      role: 'Frontend',
      tone: 'lime',
      contribution: 'Router & UI',
    },
    {
      slug: 'adam',
      name: 'Adam Priyatna',
      role: 'Fullstack',
      tone: 'blue',
      contribution: 'API proyek',
    },
  ],
}

const ALL_PROJECTS = [
  DETAIL,
  {
    slug: 'pantau-banjir',
    title: 'Pantau Banjir',
    summary: 'Dashboard ketinggian air sungai.',
    category: 'Web App',
    category_slug: 'web-app',
    year: 2026,
    tone: 'sage',
    featured: true,
    stack: ['Vue 3'],
    members: [],
  },
  {
    slug: 'sehatku-design-system',
    title: 'Sehatku Design System',
    summary: 'Design system klinik.',
    category: 'UI/UX',
    category_slug: 'ui-ux',
    year: 2025,
    tone: 'lime',
    featured: false,
    stack: ['Figma'],
    members: [],
  },
  {
    slug: 'ruang-kelas',
    title: 'Ruang Kelas',
    summary: 'LMS ringan.',
    category: 'Web App',
    category_slug: 'web-app',
    year: 2024,
    tone: 'lime',
    featured: false,
    stack: ['Laravel'],
    members: [],
  },
]

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

async function mountDetail(slug = 'gatra-tiket') {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push(`/projects/${slug}`)
  await router.isReady()
  const wrapper = mount(ProjectDetailView, {
    props: { slug },
    global: { plugins: [router] },
  })
  return { wrapper, router }
}

let fetchMock

beforeEach(() => {
  resetBreadcrumbLabel()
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

describe('ProjectDetailView', () => {
  it('menampilkan loading lalu detail proyek, breadcrumb, anggota, dan proyek terkait', async () => {
    fetchMock.mockImplementation((url) => {
      const target = String(url)
      if (target.endsWith('/projects/gatra-tiket')) {
        return Promise.resolve(jsonResponse(200, { data: DETAIL }))
      }
      if (target.endsWith('/projects')) {
        return Promise.resolve(jsonResponse(200, { data: ALL_PROJECTS }))
      }
      return Promise.resolve(jsonResponse(404, { message: 'Proyek tidak ditemukan.' }))
    })

    const { wrapper } = await mountDetail('gatra-tiket')
    expect(wrapper.find('[aria-busy="true"]').exists()).toBe(true)

    await flushPromises()

    expect(wrapper.find('h1.ptitle2').text()).toBe('Gatra Tiket')
    expect(wrapper.find('[aria-current="page"]').text()).toBe('Gatra Tiket')
    expect(wrapper.find('.pspec').text()).toContain('Komunitas Musik Bandung')
    expect(wrapper.find('.pspec').text()).toContain('Karya pilihan')
    expect(wrapper.find('.story').text()).toContain('Gatra membantu komunitas')
    expect(wrapper.findAll('.hl li')).toHaveLength(2)

    const memberLinks = wrapper.findAll('.crew a')
    expect(memberLinks).toHaveLength(2)
    expect(memberLinks[0].attributes('href')).toBe('/team/fathin')
    expect(memberLinks[0].text()).toContain('Router & UI')

    // Proyek terkait memprioritaskan kategori sama ('Web App') dan tidak menyertakan proyek aktif
    const relatedTitles = wrapper.findAll('.related .work h3').map((h) => h.text())
    expect(relatedTitles).toEqual(['Pantau Banjir', 'Ruang Kelas'])
  })

  it('slug baru pada prop memuat ulang detail proyek tanpa remount', async () => {
    fetchMock.mockImplementation((url) => {
      const target = String(url)
      if (target.endsWith('/projects/gatra-tiket')) {
        return Promise.resolve(jsonResponse(200, { data: DETAIL }))
      }
      if (target.endsWith('/projects/sehatku-design-system')) {
        return Promise.resolve(jsonResponse(200, { data: ALL_PROJECTS[2] }))
      }
      return Promise.resolve(jsonResponse(200, { data: ALL_PROJECTS }))
    })

    const { wrapper } = await mountDetail('gatra-tiket')
    await flushPromises()
    expect(wrapper.find('h1.ptitle2').text()).toBe('Gatra Tiket')

    await wrapper.setProps({ slug: 'sehatku-design-system' })
    await flushPromises()

    expect(wrapper.find('h1.ptitle2').text()).toBe('Sehatku Design System')
    expect(wrapper.find('[aria-current="page"]').text()).toBe('Sehatku Design System')
  })

  it('judul tab memakai judul SEO proyek, atau judul proyek bila SEO kosong', async () => {
    const other = { ...ALL_PROJECTS[2], seo_title: null }
    fetchMock.mockImplementation((url) => {
      const target = String(url)
      if (target.endsWith('/projects/gatra-tiket')) {
        return Promise.resolve(jsonResponse(200, { data: { ...DETAIL, seo_title: 'Tiket acara' } }))
      }
      if (target.endsWith('/projects/sehatku-design-system')) {
        return Promise.resolve(jsonResponse(200, { data: other }))
      }
      return Promise.resolve(jsonResponse(200, { data: ALL_PROJECTS }))
    })

    const { wrapper, router } = await mountDetail('gatra-tiket')
    const doc = { title: '' }
    installDocumentTitle(router, doc)
    await flushPromises()
    expect(doc.title).toBe('Tiket acara')

    await router.push('/projects/sehatku-design-system')
    await wrapper.setProps({ slug: 'sehatku-design-system' })
    await flushPromises()
    expect(doc.title).toBe("Sehatku Design System · 3's Studio")
  })

  it('404 menampilkan halaman Proyek tidak ditemukan dengan tautan ke daftar karya', async () => {
    fetchMock.mockResolvedValue(jsonResponse(404, { message: 'Proyek tidak ditemukan.' }))

    const { wrapper } = await mountDetail('tidak-ada')
    await flushPromises()

    expect(wrapper.find('.nf h1').text()).toBe('Proyek tidak ditemukan')
    expect(wrapper.find('.nf').text()).toContain('tidak-ada')
    expect(wrapper.find('.nf a').attributes('href')).toBe('/projects')
  })

  it('error 500 menampilkan alert dan tombol Coba lagi memanggil API ulang', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(500, { message: 'Server error' }))
      .mockResolvedValueOnce(jsonResponse(200, { data: DETAIL }))
      .mockResolvedValueOnce(jsonResponse(200, { data: ALL_PROJECTS }))

    const { wrapper } = await mountDetail('gatra-tiket')
    await flushPromises()

    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    await wrapper.find('[role="alert"] button').trigger('click')
    await flushPromises()

    expect(wrapper.find('h1.ptitle2').text()).toBe('Gatra Tiket')
  })
})
