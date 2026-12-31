import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { routes } from '@/router/routes'
import { resetBreadcrumbLabel } from '@/composables/useBreadcrumb'
import MemberDetailView from '../MemberDetailView.vue'
import { resetPageContent } from '@/composables/usePageContent'

const DETAIL = {
  id: 1,
  slug: 'fathin',
  name: 'Fathin Abrar Athaullah',
  role: 'Fullstack Developer',
  role_key: 'fullstack',
  bio: 'Menyambungkan Vue dan Laravel, dari autentikasi sampai sistem desain.',
  about: 'Fathin memegang fondasi aplikasi: router, autentikasi admin, dan sistem desain.',
  city: 'Bandung',
  email: 'fathin@3s-studio.test',
  tone: 'lime',
  available: true,
  project_count: 1,
  skills: [
    { name: 'Vue.js', level: 88 },
    { name: 'Laravel', level: 82 },
  ],
  socials: {
    github: 'codebetterthanyesterday',
    linkedin: 'https://linkedin.com/in/fathin',
  },
  experiences: [
    {
      id: 1,
      period: '2026',
      title: 'Fullstack Developer',
      org: "3's Studio",
      description: 'Membangun fondasi web portofolio tim.',
    },
  ],
  projects: [
    {
      id: 10,
      slug: 'gatra-tiket',
      title: 'Gatra Tiket',
      summary: 'Platform tiket acara komunitas.',
      category: 'Web App',
      year: 2026,
      tone: 'blue',
      featured: true,
      stack: ['Vue 3', 'Laravel'],
      members: [{ slug: 'fathin', name: 'Fathin Abrar', tone: 'lime' }],
    },
  ],
}

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

async function mountDetail(path = '/team/fathin', slug = 'fathin') {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push(path)
  await router.isReady()
  const wrapper = mount(MemberDetailView, {
    props: { slug },
    global: { plugins: [router] },
  })
  return { wrapper, router }
}

let fetchMock

beforeEach(() => {
  resetBreadcrumbLabel()
  resetPageContent()
  fetchMock = vi.fn()
  // Konten Global (email cadangan) dijawab terpisah agar fetchMock hanya melihat API anggota.
  vi.stubGlobal('fetch', (url, init) =>
    String(url).includes('/pages/')
      ? Promise.resolve(jsonResponse(404, { message: 'Tidak ditemukan' }))
      : fetchMock(url, init),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('MemberDetailView', () => {
  it('menampilkan loading lalu profil anggota, bio, skill meter, tautan sosial, breadcrumb, dan menyembunyikan isian kosong', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: DETAIL }))

    const { wrapper } = await mountDetail()
    expect(wrapper.find('[aria-busy="true"]').exists()).toBe(true)

    await flushPromises()

    expect(wrapper.find('h1.pname').text()).toContain('Fathin')
    expect(wrapper.find('h1.pname .thin').text()).toBe('Abrar Athaullah')
    expect(wrapper.find('[aria-current="page"]').text()).toBe('Fathin Abrar Athaullah')
    expect(wrapper.find('.pbio').text()).toContain('Menyambungkan Vue dan Laravel')
    expect(wrapper.find('.spec').text()).toContain('Bandung')
    expect(wrapper.find('.spec').text()).toContain('@codebetterthanyesterday')

    const meters = wrapper.findAll('.meter')
    expect(meters).toHaveLength(2)
    expect(meters[0].text()).toContain('Vue.js')
    expect(meters[0].findAll('.seg10 i.on')).toHaveLength(9)
    expect(wrapper.find('.acts a[href="/contact/fathin"]').exists()).toBe(true)

    // Isian yang belum diisi tidak menampilkan baris atau teks pengganti.
    fetchMock.mockResolvedValue(
      jsonResponse(200, {
        data: { ...DETAIL, city: null, email: null, skills: [], experiences: [] },
      }),
    )
    const { wrapper: sparse } = await mountDetail('/team/fathin?tab=experiences')
    await flushPromises()

    const labels = sparse.findAll('.spec small').map((el) => el.text())
    expect(labels).toEqual(['GitHub', 'Proyek aktif'])
    expect(sparse.text()).not.toContain('Indonesia')
    expect(sparse.text()).toContain('Belum ada pengalaman')

    await sparse.findAll('[role="tab"]')[0].trigger('click')
    await flushPromises()
    expect(sparse.find('.meter').exists()).toBe(false)
  })

  it('berpindah antar tab Tentang, Proyek, dan Pengalaman serta menyinkronkan query tab', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: DETAIL }))
    const { wrapper, router } = await mountDetail()
    await flushPromises()

    const tabs = wrapper.findAll('[role="tab"]')
    expect(tabs.map((t) => t.text())).toEqual(['Tentang', 'Proyek1', 'Pengalaman1'])

    await tabs[1].trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.tab).toBe('projects')
    expect(wrapper.find('.work h3').text()).toBe('Gatra Tiket')
    expect(wrapper.find('.work').attributes('href')).toBe('/projects/gatra-tiket')

    await tabs[2].trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.tab).toBe('experiences')
    expect(wrapper.find('.tl-i').text()).toContain('Fullstack Developer')
    expect(wrapper.find('.tl-i').text()).toContain("3's Studio")
  })

  it('menonaktifkan tombol Hubungi saat anggota sedang penuh', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: { ...DETAIL, available: false } }))
    const { wrapper } = await mountDetail()
    await flushPromises()

    expect(wrapper.find('.prole').text()).toContain('Kalender sedang penuh')
    const button = wrapper.find('.acts button[aria-disabled="true"]')
    expect(button.text()).toContain('Sedang tidak menerima proyek')
    expect(button.text()).toContain('sedang penuh. Kamu tetap bisa menulis ke tim')
  })

  it('404 menampilkan halaman Anggota tidak ditemukan dengan tautan ke tim', async () => {
    fetchMock.mockResolvedValue(jsonResponse(404, { message: 'Anggota tidak ditemukan.' }))
    const { wrapper } = await mountDetail('/team/tidak-ada', 'tidak-ada')
    await flushPromises()

    expect(wrapper.find('.nf h1').text()).toBe('Anggota tidak ditemukan')
    expect(wrapper.find('.nf a').attributes('href')).toBe('/team')
  })

  it('error 500 menampilkan alert dan tombol Coba lagi memanggil API ulang', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(500, { message: 'Server error' }))
      .mockResolvedValueOnce(jsonResponse(200, { data: DETAIL }))

    const { wrapper } = await mountDetail()
    await flushPromises()

    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    await wrapper.find('[role="alert"] button').trigger('click')
    await flushPromises()

    expect(wrapper.find('h1.pname').text()).toContain('Fathin')
  })

  it('Tentang dan deskripsi pengalaman tampil berformat, atau teks polos sebagai cadangan (E14-04)', async () => {
    const [experience] = DETAIL.experiences
    const data = {
      ...DETAIL,
      about: '**Fokus**',
      about_html: '<p><strong>Fokus</strong></p>',
      experiences: [
        { ...experience, description: '- API', description_html: '<ul><li>API</li></ul>' },
        { ...experience, id: 2, description: 'satu\ndua' },
      ],
    }
    fetchMock.mockImplementation(async () => jsonResponse(200, { data }))
    const { wrapper } = await mountDetail()
    await flushPromises()
    expect(wrapper.find('.about strong').text()).toBe('Fokus')

    const other = await mountDetail('/team/fathin?tab=experiences')
    await flushPromises()
    const [formatted, plain] = other.wrapper.findAll('.exp-text')
    expect(formatted.find('li').text()).toBe('API')
    expect(plain.classes()).toContain('plain')
    expect(plain.element.textContent).toBe('satu\ndua')
  })
})
