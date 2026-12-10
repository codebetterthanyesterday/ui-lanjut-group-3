import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { routes } from '@/router/routes'
import { setAuthToken } from '@/composables/useApi'
import { useToast } from '@/composables/useToast'
import ProjectEditorView from '../ProjectEditorView.vue'

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

async function mountEditor(path = '/admin/projects/new', id = null) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push(path)
  await router.isReady()
  const wrapper = mount(ProjectEditorView, {
    props: { id },
    global: { plugins: [router] },
  })
  await flushPromises()
  return { wrapper, router }
}

let fetchMock

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  setAuthToken('token-admin')
  useToast().toasts.value = []
})

afterEach(() => {
  setAuthToken(null)
  vi.unstubAllGlobals()
  localStorage.clear()
  document.body.innerHTML = ''
})

describe('ProjectEditorView', () => {
  it('merender 5 tab dan berpindah antar tab Info, Cerita, Galeri, Tim, SEO', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: [] }))
      .mockResolvedValueOnce(jsonResponse(200, { data: [], meta: { total: 0 } }))
      .mockResolvedValueOnce(jsonResponse(200, { data: [] })) // kategori (E10-07)

    const { wrapper } = await mountEditor()

    const tabs = wrapper.findAll('.tab-btn')
    expect(tabs.map((t) => t.text())).toEqual(['Info', 'Cerita', 'Galeri', 'Tim', 'SEO'])
    expect(wrapper.find('input[placeholder*="Sistem Informasi"]').exists()).toBe(true)

    await tabs[1].trigger('click')
    expect(wrapper.find('textarea[placeholder*="Ceritakan"]').exists()).toBe(true)

    await tabs[2].trigger('click')
    expect(wrapper.text()).toContain('Tarik gambar ke sini')

    await tabs[3].trigger('click')
    expect(wrapper.text()).toContain('Pilih anggota tim')

    await tabs[4].trigger('click')
    expect(wrapper.text()).toContain('Pratinjau hasil pencarian')
  })

  it('menyimpan proyek baru dan mengarahkan ke daftar proyek', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: [] }))
      .mockResolvedValueOnce(jsonResponse(200, { data: [], meta: { total: 0 } }))
      .mockResolvedValueOnce(jsonResponse(200, { data: [] })) // kategori (E10-07)
      .mockResolvedValueOnce(jsonResponse(201, { data: { id: 15, slug: 'proyek-uji', title: 'Proyek Uji' } }))

    const { wrapper, router } = await mountEditor()

    await wrapper.find('input[placeholder*="Sistem Informasi"]').setValue('Proyek Uji')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    const postCall = fetchMock.mock.calls.find((c) => c[1]?.method === 'POST')
    expect(postCall).toBeTruthy()
    expect(postCall[0]).toMatch(/\/admin\/projects$/)
    expect(JSON.parse(postCall[1].body).title).toBe('Proyek Uji')

    await vi.waitFor(() => {
      expect(router.currentRoute.value.name).toBe('admin-projects')
    })
  })

  it('menampilkan pratinjau langsung ProjectCard yang ikut berubah saat judul diisi', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: [] }))
      .mockResolvedValueOnce(jsonResponse(200, { data: [], meta: { total: 0 } }))
      .mockResolvedValueOnce(jsonResponse(200, { data: [] })) // kategori (E10-07)

    const { wrapper } = await mountEditor()
    const preview = wrapper.find('.preview-panel')
    expect(preview.exists()).toBe(true)
    expect(preview.text()).toContain('Judul proyek baru')

    await wrapper.find('input[placeholder*="Sistem Informasi"]').setValue('Portal Portofolio')
    expect(preview.text()).toContain('Portal Portofolio')
  })

  it('tombol Terbitkan mengirim status published dan berpindah ke daftar proyek', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: [] }))
      .mockResolvedValueOnce(jsonResponse(200, { data: [], meta: { total: 0 } }))
      .mockResolvedValueOnce(jsonResponse(200, { data: [] })) // kategori (E10-07)
      .mockResolvedValueOnce(
        jsonResponse(201, { data: { id: 20, slug: 'karya-baru', title: 'Karya Baru', status: 'published' } }),
      )

    const { wrapper, router } = await mountEditor()
    await wrapper.find('input[placeholder*="Sistem Informasi"]').setValue('Karya Baru')

    const publishBtn = wrapper.findAll('button').find((b) => b.text().includes('Terbitkan'))
    await publishBtn.trigger('click')
    await flushPromises()

    const postCall = fetchMock.mock.calls.find((c) => c[1]?.method === 'POST')
    expect(JSON.parse(postCall[1].body).status).toBe('published')
    await vi.waitFor(() => {
      expect(router.currentRoute.value.name).toBe('admin-projects')
    })
  })

  it('galat 422 dari server memindahkan tab ke lokasi kolom yang salah', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: [] }))
      .mockResolvedValueOnce(jsonResponse(200, { data: [], meta: { total: 0 } }))
      .mockResolvedValueOnce(jsonResponse(200, { data: [] })) // kategori (E10-07)
      .mockResolvedValueOnce(
        jsonResponse(422, {
          message: 'Validasi gagal',
          errors: { seo_title: ['Judul SEO terlalu panjang.'] },
        }),
      )

    const { wrapper } = await mountEditor()
    await wrapper.find('input[placeholder*="Sistem Informasi"]').setValue('Karya Baru')

    const publishBtn = wrapper.findAll('button').find((b) => b.text().includes('Terbitkan'))
    await publishBtn.trigger('click')
    await flushPromises()

    expect(wrapper.find('.tab-btn.active').text()).toBe('SEO')
    expect(wrapper.text()).toContain('Judul SEO terlalu panjang.')
  })

  it('meminta konfirmasi lewat AppModal saat meninggalkan halaman dengan perubahan belum disimpan', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: [] }))
      .mockResolvedValueOnce(jsonResponse(200, { data: [], meta: { total: 0 } }))
      .mockResolvedValueOnce(jsonResponse(200, { data: [] })) // kategori (E10-07)
      .mockResolvedValueOnce(jsonResponse(200, { data: [], meta: { total: 0 } }))

    const router = createRouter({ history: createMemoryHistory(), routes })
    router.push('/admin/projects/new')
    await router.isReady()
    const wrapper = mount({ template: '<RouterView />' }, { global: { plugins: [router] } })
    await flushPromises()

    await wrapper.find('input[placeholder*="Sistem Informasi"]').setValue('Perubahan Baru')

    const navPromise = router.push('/admin/projects')
    await flushPromises()

    const leaveBtn = document.body.querySelector('.confirm-leave')
    expect(leaveBtn).toBeTruthy()
    leaveBtn.click()
    await navPromise

    expect(router.currentRoute.value.name).toBe('admin-projects')
  })

  it('menghitung skor kelengkapan konten proyek secara reaktif', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: [] }))
      .mockResolvedValueOnce(jsonResponse(200, { data: [], meta: { total: 0 } }))
      .mockResolvedValueOnce(jsonResponse(200, { data: [] })) // kategori (E10-07)

    const { wrapper } = await mountEditor()
    expect(wrapper.find('.completeness-head strong').text()).toBe('0%')

    await wrapper.find('input[placeholder*="Sistem Informasi"]').setValue('Aplikasi A')
    await wrapper.find('textarea[placeholder*="Ringkasan"]').setValue('Ringkasan singkat')

    expect(wrapper.find('.completeness-head strong').text()).toBe('25%')
  })

  it('mengubah proyek: form dan sampul diisi dari respons { data } (E10-01)', async () => {
    const project = {
      id: 5,
      slug: 'gatra',
      title: 'Gatra Tiket',
      summary: 'Ringkasan',
      tone: 'sage',
      status: 'draft',
      cover_media_id: 11,
      cover: { id: 11, url: 'http://localhost:8000/storage/media/sampul.jpg', alt: 'Layar Gatra' },
      members: [],
      stack: [],
      highlights: [],
    }
    fetchMock.mockImplementation(async (url) =>
      String(url).includes('/admin/projects/5')
        ? jsonResponse(200, { data: project })
        : jsonResponse(200, { data: [], meta: { total: 0 } }),
    )

    const { wrapper } = await mountEditor('/admin/projects/5', '5')
    expect(wrapper.find('input[placeholder*="Sistem Informasi"]').element.value).toBe('Gatra Tiket')

    await wrapper.findAll('.tab-btn')[2].trigger('click')
    expect(wrapper.find('.uploader .preview img').attributes('src')).toBe(project.cover.url)
    expect(wrapper.find('.uploader input[type="text"]').element.value).toBe('Layar Gatra')
  })

  it('galeri: dimuat dari project.gallery dan dikirim sebagai [{ media_id, caption }] (E10-03)', async () => {
    const project = {
      id: 6,
      slug: 'galeri',
      title: 'Proyek Galeri',
      tone: 'blue',
      status: 'draft',
      members: [],
      stack: [],
      highlights: [],
      gallery: [
        { id: 31, url: '/m/31.jpg', alt: 'Satu', caption: 'Halaman masuk' },
        { id: 32, url: '/m/32.jpg', alt: 'Dua', caption: null },
      ],
    }
    fetchMock.mockImplementation(async (url, options = {}) => {
      if (String(url).includes('/admin/projects/6') && options.method === 'PUT')
        return jsonResponse(200, { data: project })
      if (String(url).includes('/admin/projects/6')) return jsonResponse(200, { data: project })
      return jsonResponse(200, { data: [], meta: { total: 0 } })
    })

    const { wrapper } = await mountEditor('/admin/projects/6', '6')
    await wrapper.findAll('.tab-btn')[2].trigger('click')
    const captions = wrapper.findAll('.gallery-editor .caption input')
    expect(captions.map((c) => c.element.value)).toEqual(['Halaman masuk', ''])

    await wrapper.find('[aria-label="Pindahkan gambar 2 ke atas"]').trigger('click')
    await wrapper.findAll('.gallery-editor .caption input')[0].setValue('  Dasbor  ')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    const put = fetchMock.mock.calls.find(([, o]) => o?.method === 'PUT' || o?.method === 'PATCH')
    expect(JSON.parse(put[1].body).gallery).toEqual([
      { media_id: 32, caption: 'Dasbor' },
      { media_id: 31, caption: 'Halaman masuk' },
    ])
  })
})

