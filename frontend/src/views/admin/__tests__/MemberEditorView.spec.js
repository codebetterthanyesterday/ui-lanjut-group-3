import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { routes } from '@/router/routes'
import { setAuthToken } from '@/composables/useApi'
import { useToast } from '@/composables/useToast'
import MemberEditorView from '../MemberEditorView.vue'

const EXISTING = {
  id: 5,
  slug: 'junhaikal',
  name: 'Junhaikal',
  role: 'Backend Developer',
  role_key: 'backend',
  tone: 'blue',
  city: 'Bandung',
  email: 'junhaikal@3s-studio.test',
  bio: 'Merawat API yang rapi.',
  about: 'Fokus di backend Laravel.',
  available: true,
  skills: [{ name: 'Laravel', level: 85 }],
  socials: { github: 'JunHaikal', website: 'https://junhaikal.test' },
  experiences: [
    {
      id: 1,
      period: '2026',
      title: 'Backend Developer',
      org: "3's Studio",
      description: 'Membangun API anggota.',
    },
  ],
}

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

async function mountEditor(path = '/admin/members/new', id = null, props = {}) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push(path)
  await router.isReady()
  const wrapper = mount(MemberEditorView, {
    props: { id, ...props },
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
  document.body.innerHTML = ''
})

describe('MemberEditorView', () => {
  it('menambah anggota baru beserta skill chip dan pengalaman lalu redirect ke daftar', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(201, { data: { ...EXISTING, id: 10 } }))

    const { wrapper, router } = await mountEditor()
    await wrapper.find('input[placeholder="Contoh: Junhaikal"]').setValue('Junhaikal')
    await wrapper.find('input[placeholder="Contoh: Vue.js"]').setValue('Playwright')
    await wrapper.find('.chip-input button').trigger('click')

    // Tambah 1 pengalaman lewat RepeaterField
    const addExpBtn = wrapper.findAll('button').find((b) => b.text().includes('Tambah pengalaman'))
    await addExpBtn.trigger('click')
    await wrapper.find('input[placeholder="2025 - kini"]').setValue('2026')
    await wrapper.find('input[placeholder="Contoh: Frontend Lead"]').setValue('QA Engineer')
    await wrapper.find('input[placeholder="3\'s Studio"]').setValue("3's Studio")

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/admin\/members$/)
    expect(fetchMock.mock.calls[0][1].method).toBe('POST')
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(sent.name).toBe('Junhaikal')
    expect(sent.skills).toEqual([{ name: 'Playwright', level: 80 }])
    expect(sent.experiences).toEqual([
      {
        period: '2026',
        title: 'QA Engineer',
        org: "3's Studio",
        description: null,
        logo_media_id: null,
      },
    ])
    await vi.waitFor(() => {
      expect(router.currentRoute.value.name).toBe('admin-members')
    })
  })

  it('mode edit memuat data anggota dan menyimpan perubahan via PUT', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: EXISTING }))
      .mockResolvedValueOnce(jsonResponse(200, { data: { ...EXISTING, city: 'Jakarta' } }))

    const { wrapper } = await mountEditor('/admin/members/5', '5')
    expect(wrapper.find('input[placeholder="Contoh: Junhaikal"]').element.value).toBe('Junhaikal')
    expect(wrapper.find('.skill-item').text()).toContain('Laravel')
    expect(wrapper.find('.rep-row').text()).toContain('Backend Developer')

    await wrapper.find('input[placeholder="Bandung"]').setValue('Jakarta')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(fetchMock.mock.calls[1][0]).toMatch(/\/admin\/members\/5$/)
    expect(fetchMock.mock.calls[1][1].method).toBe('PUT')
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).city).toBe('Jakarta')
  })

  it('menampilkan error validasi lokal dan 422 dari server per kolom', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(422, {
        message: 'Periksa kembali isian yang ditandai.',
        errors: { email: ['Format email tidak valid.'] },
      }),
    )

    const { wrapper } = await mountEditor()

    // Submit kosong -> validasi lokal mencegah request
    await wrapper.find('form').trigger('submit')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Nama wajib diisi.')

    // Isi nama, lalu kirim email salah -> 422 server tampil di bawah kolom email
    await wrapper.find('input[placeholder="Contoh: Junhaikal"]').setValue('Rizki')
    await wrapper.find('input[type="email"]').setValue('bukan-email')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('Format email tidak valid.')
  })

  it('foto: dimuat dari member.photo, tampil di pratinjau, dan dikirim sebagai photo_media_id (E10-02)', async () => {
    const photo = {
      id: 21,
      url: 'http://localhost:8000/storage/media/junhaikal.jpg',
      alt: 'Potret Junhaikal',
    }
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(200, { data: { ...EXISTING, photo_media_id: 21, photo } }),
      )
      .mockResolvedValueOnce(
        jsonResponse(200, { data: { ...EXISTING, photo_media_id: 21, photo } }),
      )

    const { wrapper } = await mountEditor('/admin/members/5', '5')
    expect(wrapper.find('.uploader .preview img').attributes('src')).toBe(photo.url)
    expect(wrapper.find('.uploader input[type="text"]').element.value).toBe('Potret Junhaikal')
    expect(wrapper.find('.prev-av img').attributes('src')).toBe(photo.url)

    await wrapper.find('input[placeholder="Bandung"]').setValue('Jakarta')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).photo_media_id).toBe(21)
  })

  it('tanpa foto: uploader kosong, pratinjau memakai avatar inisial, photo_media_id null', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(200, { data: { ...EXISTING, photo_media_id: null, photo: null } }),
      )
      .mockResolvedValueOnce(jsonResponse(200, { data: EXISTING }))

    const { wrapper } = await mountEditor('/admin/members/5', '5')
    expect(wrapper.find('.uploader .drop-trigger').exists()).toBe(true)
    expect(wrapper.find('.prev-av').element.tagName.toLowerCase()).toBe('svg')

    await wrapper.find('input[placeholder="Bandung"]').setValue('Jakarta')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).photo_media_id).toBeNull()
  })

  it('logo pengalaman: dimuat dari experience.logo, bisa dilepas, dikirim sebagai logo_media_id (E10-06)', async () => {
    const data = {
      ...EXISTING,
      experiences: [
        {
          ...EXISTING.experiences[0],
          logo_media_id: 41,
          logo: { id: 41, url: '/m/logo.png', alt: 'Logo 3s' },
        },
        { id: 2, period: '2025', title: 'Asisten', org: 'Lab RPL', description: null, logo: null },
      ],
    }
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data }))
      .mockResolvedValueOnce(jsonResponse(200, { data }))
      .mockResolvedValueOnce(jsonResponse(200, { data }))

    const { wrapper } = await mountEditor('/admin/members/5', '5')
    const logos = wrapper.findAll('.logo-field')
    expect(logos[0].find('img').attributes('src')).toBe('/m/logo.png')
    expect(logos[1].find('.initials').text()).toBe('LR')

    await wrapper.find('input[placeholder="Bandung"]').setValue('Jakarta')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(
      JSON.parse(fetchMock.mock.calls[1][1].body).experiences.map((e) => e.logo_media_id),
    ).toEqual([41, null])

    await logos[0].find('[aria-label^="Lepas logo"]').trigger('click')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(JSON.parse(fetchMock.mock.calls[2][1].body).experiences[0].logo_media_id).toBeNull()
  })

  describe('richtext (E14-04)', () => {
    const row = (n, description) => ({
      id: n,
      period: '2026',
      title: `Kerja ${n}`,
      org: 'Tim',
      description,
    })
    const DATA = {
      ...EXISTING,
      // Judul peran sama dengan bawaan form, tetapi kelompoknya lain: tidak boleh ikut diganti.
      role: 'Frontend Developer',
      about: '* satu\n* dua\n\n__tebal__',
      experiences: [row(1, '* a\n* b'), row(2, 'baris\nbaru'), row(3, '## Judul lama')],
      version: 1,
      draft_version: 0,
    }
    const areas = (wrapper) => wrapper.findAll('.rep-row [role=textbox]')
    const texts = (wrapper) => areas(wrapper).map((area) => area.text())
    const act = (wrapper, i, label) =>
      wrapper.findAll('.rep-row')[i].find(`[aria-label="${label}"]`).trigger('click')
    const paste = (area, html) => area.element.editor.commands.insertContentAt(0, html)

    async function openMember(props) {
      const result = await mountEditor('/admin/members/5', '5', props)
      await vi.waitFor(() => expect(areas(result.wrapper)).toHaveLength(3))
      return result.wrapper
    }

    it('membuka anggota di Admin tidak mengubah status', async () => {
      fetchMock.mockImplementation(async () => jsonResponse(200, { data: DATA }))
      const wrapper = await openMember()
      expect(texts(wrapper)[2]).toBe('## Judul lama')
      expect(wrapper.text()).toContain('Tersimpan')
      expect(wrapper.text()).not.toContain('Belum disimpan')
      expect(new Set(areas(wrapper).map((area) => area.attributes('id'))).size).toBe(3)
    })

    it('membuka Profil saya tidak menyimpan draf, mengubah isi baru menyimpannya', async () => {
      fetchMock.mockImplementation(async () => jsonResponse(200, { data: DATA, draft_version: 1 }))
      const wrapper = await openMember({ personal: true })
      const puts = () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'PUT')
      await new Promise((resolve) => setTimeout(resolve, 1500))
      expect(puts()).toHaveLength(0)

      paste(areas(wrapper)[1], '<p><strong>API</strong></p>')
      await vi.waitFor(() => expect(puts()).toHaveLength(1), { timeout: 3000 })
      const { profile } = JSON.parse(puts()[0][1].body)
      expect(profile.about).toBe(DATA.about)
      expect(profile.experiences[0].description).toBe('* a\n* b')
      expect(profile.experiences[1].description).toContain('**API**')
    })

    it('simpan otomatis tidak mengunci tombol, dan Terbitkan menunggunya selesai', async () => {
      let finishAutosave
      const sent = []
      fetchMock.mockImplementation((url, init = {}) => {
        if (init.method === 'PUT' && !sent.length) {
          sent.push('PUT')
          return new Promise((resolve) => {
            finishAutosave = () => resolve(jsonResponse(200, { draft_version: 1 }))
          })
        }
        if (['PUT', 'POST'].includes(init.method))
          sent.push(`${init.method} ${String(url).split('/').pop()}`)
        return Promise.resolve(jsonResponse(200, { data: DATA, draft_version: 2, slug: 'x' }))
      })
      const wrapper = await openMember({ personal: true })
      const button = (text) =>
        wrapper
          .findAll('.editor-bar-actions .btn')
          .find((item) => item.find('.lbl').text() === text)
      expect(button('Terbitkan').attributes('aria-disabled')).toBe('true')
      expect(button('Terbitkan').text()).toContain('Belum ada perubahan untuk diterbitkan.')

      await wrapper.find('input[placeholder="Bandung"]').setValue('Jakarta')
      await vi.waitFor(() => expect(sent).toHaveLength(1), { timeout: 3000 })
      expect(button('Terbitkan').attributes('aria-disabled')).toBeUndefined()
      expect(wrapper.find('.form-lock').element.disabled).toBe(false)

      await button('Terbitkan').trigger('click')
      await flushPromises()
      expect(button('Terbitkan').attributes('aria-busy')).toBe('true')
      expect(sent).toHaveLength(1)
      finishAutosave()
      await flushPromises()
      expect(sent).toEqual(['PUT', 'PUT profile', 'POST publish'])
      // Tunggu halaman profil selesai dimuat supaya impornya tidak tertinggal setelah test berakhir.
      const { currentRoute } = wrapper.vm.$router
      await vi.waitFor(() => expect(currentRoute.value.path).toBe('/team/x'), { timeout: 4000 })
    })

    it('menggeser dan menghapus pengalaman membawa isi serta galatnya', async () => {
      fetchMock.mockImplementation(async (url, init) =>
        init?.method === 'PUT'
          ? jsonResponse(422, {
              message: 'Periksa',
              errors: { 'experiences.1.description': ['Terlalu panjang.'] },
            })
          : jsonResponse(200, { data: DATA }),
      )
      const wrapper = await openMember()
      paste(areas(wrapper)[1], '<p>baru</p>')
      await wrapper.find('form').trigger('submit')
      await flushPromises()
      const invalid = () => areas(wrapper).map((area) => area.attributes('aria-invalid'))
      expect(invalid()).toEqual(['false', 'true', 'false'])

      const edited = texts(wrapper)[1]
      await act(wrapper, 1, 'Naikkan urutan')
      expect(texts(wrapper)).toEqual([edited, 'ab', '## Judul lama'])
      expect(invalid()).toEqual(['true', 'false', 'false'])

      await act(wrapper, 0, 'Hapus baris')
      expect(texts(wrapper)).toEqual(['ab', '## Judul lama'])
      expect(invalid()).toEqual(['false', 'false'])
      expect(wrapper.text()).not.toContain('Perlu diperbaiki')
    })
  })
})
