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

/** Teks tombol tanpa alasan nonaktif yang disembunyikan. */
const labelOf = (button) => (button.find('.lbl').exists() ? button.find('.lbl') : button).text()
const titleInput = (wrapper) => wrapper.find('input[placeholder*="Sistem Informasi"]')

const openSections = (wrapper) =>
  wrapper.findAll('.collapse.open .collapse-title').map((title) => title.text())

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
  it('merender 5 bagian; Buka semua dan Ciutkan semua mengatur seluruhnya', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: [] }))
      .mockResolvedValueOnce(jsonResponse(200, { data: [], meta: { total: 0 } }))
      .mockResolvedValueOnce(jsonResponse(200, { data: [] })) // kategori (E10-07)

    const { wrapper } = await mountEditor()

    expect(wrapper.findAll('.collapse-title').map((t) => t.text())).toEqual([
      'Informasi',
      'Cerita',
      'Gambar',
      'Tim',
      'SEO',
    ])
    expect(openSections(wrapper)).toEqual(['Informasi'])
    expect(wrapper.find('input[placeholder*="Sistem Informasi"]').exists()).toBe(true)

    expect(wrapper.findComponent({ name: 'RichTextEditor' }).props('maxLength')).toBe(20000)

    expect(wrapper.text()).toContain('Tarik gambar ke sini')

    expect(wrapper.text()).toContain('Pilih anggota tim')

    expect(wrapper.text()).toContain('Pratinjau hasil pencarian')

    const toggle = wrapper.find('.editor-tools .text-button')
    await toggle.trigger('click')
    expect(openSections(wrapper)).toHaveLength(5)
    await toggle.trigger('click')
    expect(openSections(wrapper)).toHaveLength(0)
  })

  it('membuka proyek tidak membuat draf otomatis atau status belum disimpan', async () => {
    const data = { id: 7, title: 'Pantau', body: '* satu\n* dua', version: 1 }
    fetchMock.mockImplementation(async (url) =>
      jsonResponse(200, { data: url.endsWith('projects/7') ? data : [] }),
    )
    const { wrapper } = await mountEditor('/admin/projects/7', '7')
    await vi.waitFor(() => expect(wrapper.find('[role=textbox] li').text()).toBe('satu'))
    expect(wrapper.text()).not.toContain('Belum disimpan')
    expect(localStorage.getItem('portofolio.project.draft.7')).toBeNull()
    await wrapper.find('input[placeholder*="Sistem Informasi"]').setValue('Pantau Kebun')
    expect(localStorage.getItem('portofolio.project.draft.7')).toContain('Pantau Kebun')
  })

  it('menyimpan proyek baru dan mengarahkan ke daftar proyek', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: [] }))
      .mockResolvedValueOnce(jsonResponse(200, { data: [], meta: { total: 0 } }))
      .mockResolvedValueOnce(jsonResponse(200, { data: [] })) // kategori (E10-07)
      .mockResolvedValueOnce(
        jsonResponse(201, { data: { id: 15, slug: 'proyek-uji', title: 'Proyek Uji' } }),
      )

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
        jsonResponse(201, {
          data: { id: 20, slug: 'karya-baru', title: 'Karya Baru', status: 'published' },
        }),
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

  it('galat 422 dari server membuka bagian yang berisi kolom yang salah', async () => {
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

    expect(openSections(wrapper)).toContain('SEO')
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

  it('teknologi dan poin sorotan disimpan sebagai teks, sesuai aturan API', async () => {
    fetchMock.mockImplementation(async () => jsonResponse(200, { data: [], meta: { total: 0 } }))
    const { wrapper } = await mountEditor()
    await wrapper.find('input[placeholder*="Sistem Informasi"]').setValue('Karya Baru')
    for (const [label, value] of [
      ['Teknologi baru', 'Vue 3'],
      ['Poin sorotan baru', 'Beli tiket dalam 3 langkah'],
    ]) {
      const input = wrapper.find(`input[aria-label="${label}"]`)
      await input.setValue(value)
      await input.trigger('keydown', { key: 'Enter' })
    }
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    const post = fetchMock.mock.calls.find(([, options]) => options?.method === 'POST')
    expect(JSON.parse(post[1].body)).toMatchObject({
      stack: ['Vue 3'],
      highlights: ['Beli tiket dalam 3 langkah'],
    })
  })

  describe('proyek yang punya ketua', () => {
    const dina = { id: 1, slug: 'dina', name: 'Dina', role: 'UI', tone: 'lime' }
    const eko = { id: 2, slug: 'eko', name: 'Eko', role: 'API', tone: 'blue' }
    const project = {
      id: 8,
      slug: 'pantau',
      title: 'Pantau',
      tone: 'blue',
      status: 'published',
      version: 3,
      team_version: 'a1',
      lead: dina,
      members: [{ ...dina, contribution: 'Antarmuka', status: 'accepted' }],
      stack: [],
      highlights: [],
      gallery: [],
    }

    /** `saves` berisi jawaban PUT berurutan; `current` adalah isi proyek di server. */
    async function open(current = project, saves = []) {
      const state = { current, puts: [] }
      fetchMock.mockImplementation(async (url, options = {}) => {
        if (String(url).includes('/admin/projects/8')) {
          if (options.method === 'PUT') {
            state.puts.push(JSON.parse(options.body))
            return saves.shift() ?? jsonResponse(200, { data: state.current })
          }
          return jsonResponse(200, { data: state.current })
        }
        if (/\/members/.test(String(url))) return jsonResponse(200, { data: [dina, eko] })
        return jsonResponse(200, { data: [], meta: { total: 0 } })
      })
      const { wrapper } = await mountEditor('/admin/projects/8', '8')
      return { wrapper, state }
    }
    const save = async (wrapper) => {
      await wrapper.find('form').trigger('submit')
      await flushPromises()
    }
    const press = async (wrapper, text) => {
      await wrapper
        .findAll('button')
        .find((b) => labelOf(b) === text)
        .trigger('click')
      await flushPromises()
    }

    it('mengirim versi, tetapi tidak mengirim tim yang tidak diubah', async () => {
      const { wrapper, state } = await open()
      await titleInput(wrapper).setValue('Judul baru')
      await save(wrapper)
      expect(state.puts[0].version).toBe(3)
      expect(state.puts[0]).not.toHaveProperty('members')
      expect(state.puts[0]).not.toHaveProperty('lead_member_id')
    })

    it('ketua baru otomatis masuk tim dan tidak bisa dikeluarkan', async () => {
      const { wrapper, state } = await open()
      const select = wrapper.findAll('select').find((s) => s.text().includes('Tanpa ketua'))
      expect(select.element.value).toBe('1')
      await select.setValue('2')
      const chip = wrapper.findAll('.member-chip').find((c) => c.text().includes('Eko'))
      expect(chip.attributes('aria-disabled')).toBe('true')
      expect(chip.text()).toContain('Ganti ketuanya dulu')
      await save(wrapper)
      expect(state.puts[0]).toMatchObject({
        lead_member_id: 2,
        team_version: 'a1',
        members: [
          { id: 1, contribution: 'Antarmuka' },
          { id: 2, contribution: null },
        ],
      })
    })

    it('bentrok: isian bertahan, lalu bisa menimpa dengan versi terbaru', async () => {
      const { wrapper, state } = await open(project, [jsonResponse(409, { message: 'Berubah' })])
      await wrapper.find('input[placeholder*="Sistem Informasi"]').setValue('Dari admin')
      await save(wrapper)
      expect(wrapper.text()).toContain('diubah orang lain')
      state.current = { ...project, title: 'Dari ketua', version: 4 }
      await press(wrapper, 'Timpa dengan isianku')
      expect(state.puts[1]).toMatchObject({ title: 'Dari admin', version: 4 })
    })

    it('bentrok: bisa memakai versi terbaru', async () => {
      const { wrapper, state } = await open(project, [jsonResponse(409, { message: 'Berubah' })])
      await wrapper.find('input[placeholder*="Sistem Informasi"]').setValue('Dari admin')
      await save(wrapper)
      state.current = { ...project, title: 'Dari ketua', version: 4 }
      await press(wrapper, 'Pakai versi terbaru')
      expect(wrapper.find('input[placeholder*="Sistem Informasi"]').element.value).toBe(
        'Dari ketua',
      )
      expect(wrapper.text()).not.toContain('diubah orang lain')
      await titleInput(wrapper).setValue('Judul baru')
      await save(wrapper)
      expect(state.puts[1].version).toBe(4)
    })

    it.each([
      ['draft', ['Simpan draf', 'Terbitkan'], ['Arsipkan']],
      ['published', ['Simpan perubahan'], ['Kembalikan ke draf', 'Arsipkan']],
      ['archived', ['Simpan', 'Terbitkan'], ['Kembalikan ke draf']],
    ])('status %s menentukan tombol dan menu di bilah', async (status, actions, menu) => {
      const { wrapper } = await open({ ...project, status })
      const bar = wrapper.find('.editor-bar-actions')
      const inMenu = bar.findAll('.action-menu button').map((b) => b.text())
      const all = bar.findAll('button').map(labelOf)
      expect(inMenu).toEqual(menu)
      expect(all.filter((text) => text && !inMenu.includes(text))).toEqual(actions)
      expect(wrapper.text()).not.toContain('Status publikasi')
    })

    it('menyimpan proyek terbit tidak mengirim status, jadi tidak ditarik dari situs', async () => {
      const { wrapper, state } = await open()
      await titleInput(wrapper).setValue('Judul baru')
      await press(wrapper, 'Simpan perubahan')
      expect(state.puts).toHaveLength(1)
      expect(state.puts[0]).not.toHaveProperty('status')
    })

    it.each([
      ['Kembalikan ke draf', 'draft'],
      ['Arsipkan', 'archived'],
    ])('%s mengirim status %s', async (label, status) => {
      const { wrapper, state } = await open()
      await press(wrapper, label)
      expect(state.puts[0].status).toBe(status)
    })

    it('bentrok saat mengarsipkan: menimpa tetap mengarsipkan', async () => {
      const { wrapper, state } = await open(project, [jsonResponse(409, { message: 'Berubah' })])
      await press(wrapper, 'Arsipkan')
      state.current = { ...project, version: 4 }
      await press(wrapper, 'Timpa dengan isianku')
      expect(state.puts[1]).toMatchObject({ status: 'archived', version: 4 })
    })

    it('tanpa perubahan: Simpan nonaktif dengan alasan, Terbitkan tetap aktif', async () => {
      const { wrapper, state } = await open({ ...project, status: 'draft' })
      const find = (text) => wrapper.findAll('button').find((b) => labelOf(b) === text)
      expect(find('Simpan draf').attributes('aria-disabled')).toBe('true')
      expect(find('Simpan draf').text()).toContain('Belum ada perubahan untuk disimpan.')
      expect(find('Terbitkan').attributes('aria-disabled')).toBeUndefined()

      await save(wrapper)
      expect(state.puts).toHaveLength(0)
      expect(useToast().toasts.value[0].text).toContain('Belum ada perubahan')

      await titleInput(wrapper).setValue('Judul baru')
      expect(find('Simpan draf').attributes('aria-disabled')).toBeUndefined()
    })

    it('spinner hanya di tombol yang ditekan, aksi lain dan isian terkunci', async () => {
      let answer
      const slow = new Promise((resolve) => (answer = resolve))
      const { wrapper, state } = await open({ ...project, status: 'draft' }, [slow])
      const find = (text) => wrapper.findAll('button').find((b) => labelOf(b) === text)
      await titleInput(wrapper).setValue('Judul baru')
      find('Simpan draf').trigger('click')
      find('Simpan draf').trigger('click')
      await find('Terbitkan').trigger('click')
      await flushPromises()

      expect(state.puts).toHaveLength(1)
      expect(find('Simpan draf').attributes('aria-busy')).toBe('true')
      expect(find('Terbitkan').attributes('aria-busy')).toBeUndefined()
      expect(find('Terbitkan').element.disabled).toBe(true)
      expect(wrapper.find('.form-lock').element.disabled).toBe(true)

      answer(jsonResponse(500, { message: 'x' }))
      await flushPromises()
      expect(find('Terbitkan').element.disabled).toBe(false)
      expect(titleInput(wrapper).element.value).toBe('Judul baru')
    })

    it('memberi tahu perubahan ketua yang menunggu dan menautkan ke tinjauannya', async () => {
      const { wrapper } = await open({ ...project, has_changes: true, pending_review: 'publish' })
      expect(wrapper.text()).toContain('Ketua punya perubahan yang belum disetujui')
      expect(wrapper.find('a[href="/admin/projects?review=8"]').exists()).toBe(true)
    })
  })
})
