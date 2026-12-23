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

async function mountEditor(path = '/admin/members/new', id = null) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push(path)
  await router.isReady()
  const wrapper = mount(MemberEditorView, {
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
})
