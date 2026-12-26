import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { routes } from '@/router/routes'
import { setAuthToken } from '@/composables/useApi'
import { useToast } from '@/composables/useToast'
import ProjectListView from '../ProjectListView.vue'

const PROJECTS = [
  {
    id: 1,
    slug: 'gatra-tiket',
    title: 'Gatra Tiket',
    category: 'Web App',
    category_slug: 'web-app',
    year: 2026,
    client: 'Komunitas Musik',
    status: 'published',
    featured: true,
    tone: 'blue',
    members: [{ id: 1, slug: 'fathin', name: 'Fathin' }],
  },
  {
    id: 2,
    slug: 'kopi-kala-pos',
    title: 'Kopi Kala POS',
    category: 'Mobile',
    category_slug: 'mobile',
    year: 2025,
    client: 'Kopi Kala',
    status: 'draft',
    featured: false,
    tone: 'sage',
    members: [],
  },
]

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

async function mountList(path = '/admin/projects') {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push(path)
  await router.isReady()
  const wrapper = mount(ProjectListView, {
    global: { plugins: [router], stubs: { ProjectReviews: true } },
  })
  await flushPromises()
  return { wrapper, router }
}

const statusOption = (wrapper, row, status) =>
  wrapper.findAll('tbody tr')[row].find(`.status-option[data-status="${status}"]`)

let fetchMock

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  setAuthToken('token-admin')
  useToast().toasts.value = []
})

afterEach(() => {
  vi.useRealTimers()
  setAuthToken(null)
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('ProjectListView', () => {
  it('memuat daftar proyek admin, menampilkan tabel, status, dan tautan aksi', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, { data: PROJECTS, meta: { current_page: 1, last_page: 1, total: 2 } }),
    )

    const { wrapper } = await mountList()

    expect(fetchMock.mock.calls[0][0]).toMatch(/\/admin\/projects\?sort=featured&page=1$/)
    const rows = wrapper.findAll('tbody tr')
    expect(rows).toHaveLength(2)
    expect(rows[0].text()).toContain('Gatra Tiket')
    expect(rows[0].find('.star').attributes('aria-pressed')).toBe('true')
    expect(rows[0].text()).toContain('Terbit')
    expect(rows[1].text()).toContain('Draf')

    // Tautan edit selalu ada, tautan "Lihat di situs" hanya untuk proyek Terbit
    expect(rows[0].find('a[href="/admin/projects/1"]').exists()).toBe(true)
    expect(rows[0].find('a[href="/projects/gatra-tiket"]').exists()).toBe(true)
    expect(rows[1].find('a[href="/projects/kopi-kala-pos"]').exists()).toBe(false)
  })

  it('membaca filter awal dari route.query dan menyinkronkan perubahan filter ke URL', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, { data: [PROJECTS[1]], meta: { current_page: 1, last_page: 1, total: 1 } }),
    )

    const { wrapper, router } = await mountList('/admin/projects?status=draft&search=Kala')

    expect(fetchMock.mock.calls[0][0]).toMatch(/search=Kala/)
    expect(fetchMock.mock.calls[0][0]).toMatch(/status=draft/)
    expect(wrapper.find('input[type="search"]').element.value).toBe('Kala')
    const tab = (name) => wrapper.findAll('[role="tab"]').find((item) => item.text() === name)
    expect(tab('Draf').attributes('aria-selected')).toBe('true')

    await tab('Terbit').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.query.status).toBe('published')
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[1][0]).toMatch(/status=published/)
  })

  it('paginasi memperbarui query page dan memuat halaman berikutnya', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(200, {
          data: [PROJECTS[0]],
          meta: { current_page: 1, last_page: 2, total: 2 },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(200, {
          data: [PROJECTS[1]],
          meta: { current_page: 2, last_page: 2, total: 2 },
        }),
      )

    const { wrapper, router } = await mountList()
    expect(wrapper.find('.pager').text()).toContain('Halaman 1 dari 2')

    const nextBtn = wrapper.findAll('.pager button')[1]
    await nextBtn.trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.query.page).toBe('2')
    expect(fetchMock.mock.calls[1][0]).toMatch(/page=2/)
    expect(wrapper.find('tbody tr').text()).toContain('Kopi Kala POS')
  })

  it('menampilkan empty state khusus saat filter tidak menemukan hasil dan bisa di-reset', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(200, { data: [], meta: { current_page: 1, last_page: 1, total: 0 } }),
      )
      .mockResolvedValueOnce(
        jsonResponse(200, { data: PROJECTS, meta: { current_page: 1, last_page: 1, total: 2 } }),
      )

    const { wrapper, router } = await mountList('/admin/projects?search=TidakAda')

    expect(wrapper.find('[role="status"] h3').text()).toBe('Tidak ada proyek yang cocok')
    await wrapper.find('[role="status"] button').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.query).toEqual({})
    expect(wrapper.findAll('tbody tr')).toHaveLength(2)
  })

  it('mengubah status proyek melalui PATCH dan memperbarui StatusBadge + toast', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(200, { data: PROJECTS, meta: { current_page: 1, last_page: 1, total: 2 } }),
      )
      .mockResolvedValueOnce(jsonResponse(200, { data: { ...PROJECTS[1], status: 'published' } }))

    const { wrapper } = await mountList()
    await statusOption(wrapper, 1, 'published').trigger('click')
    await flushPromises()

    expect(fetchMock.mock.calls[1][0]).toMatch(/\/admin\/projects\/2$/)
    expect(fetchMock.mock.calls[1][1].method).toBe('PATCH')
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ status: 'published' })

    const secondRow = wrapper.findAll('tbody tr')[1]
    expect(secondRow.find('.status-button .chip').text()).toBe('Terbit')
    expect(useToast().toasts.value[0].text).toContain('Terbit')
  })

  it('mengubah status unggulan melalui PATCH dan memperbarui tombol pilihan', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(200, { data: PROJECTS, meta: { current_page: 1, last_page: 1, total: 2 } }),
      )
      .mockResolvedValueOnce(jsonResponse(200, { data: { ...PROJECTS[1], featured: true } }))

    const { wrapper } = await mountList()
    const starBtn = wrapper.find('button[aria-label="Tandai Kopi Kala POS sebagai pilihan"]')

    expect(starBtn.attributes('aria-pressed')).toBe('false')
    await starBtn.trigger('click')
    await flushPromises()

    expect(fetchMock.mock.calls[1][0]).toMatch(/\/admin\/projects\/2$/)
    expect(fetchMock.mock.calls[1][1].method).toBe('PATCH')
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ is_featured: true })
    expect(
      wrapper
        .find('button[aria-label="Hapus Kopi Kala POS dari pilihan"]')
        .attributes('aria-pressed'),
    ).toBe('true')
  })

  it('gagal ubah status mengembalikan status semula dan memunculkan toast error', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(200, { data: PROJECTS, meta: { current_page: 1, last_page: 1, total: 2 } }),
      )
      .mockResolvedValueOnce(jsonResponse(500, { message: 'Server error' }))

    const { wrapper } = await mountList()
    await statusOption(wrapper, 1, 'archived').trigger('click')
    await flushPromises()

    expect(statusOption(wrapper, 1, 'draft').attributes('aria-pressed')).toBe('true')
    expect(wrapper.findAll('.status-button .chip')[1].text()).toBe('Draf')
    expect(useToast().toasts.value[0].bad).toBe(true)
  })

  it('aksi di dua baris berjalan bersamaan tanpa saling membatalkan', async () => {
    const answers = {}
    fetchMock.mockImplementation((url, { method, signal } = {}) => {
      if (method !== 'PATCH')
        return Promise.resolve(
          jsonResponse(200, { data: PROJECTS, meta: { current_page: 1, last_page: 1, total: 2 } }),
        )
      return new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(new DOMException('batal', 'AbortError')))
        answers[String(url).split('/').pop()] = resolve
      })
    })
    const { wrapper } = await mountList()
    const star = (row) => wrapper.findAll('tbody tr')[row].find('.star')
    await star(0).trigger('click')
    await star(0).trigger('click')
    await star(1).trigger('click')
    await flushPromises()

    expect(Object.keys(answers)).toEqual(['1', '2'])
    expect(star(0).attributes('aria-busy')).toBe('true')
    expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'PATCH')).toHaveLength(2)

    answers[2](jsonResponse(200, { data: { ...PROJECTS[1], featured: true } }))
    await flushPromises()
    expect(star(1).attributes('aria-busy')).toBeUndefined()
    expect(star(0).attributes('aria-busy')).toBe('true')
    answers[1](jsonResponse(200, { data: PROJECTS[0] }))
    await flushPromises()
    expect(useToast().toasts.value.some((item) => item.bad)).toBe(false)
  })

  it('hapus proyek membuka AppModal, menghapus di tampilan, dan memanggil DELETE setelah 6 detik', async () => {
    vi.useFakeTimers()
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(200, { data: PROJECTS, meta: { current_page: 1, last_page: 1, total: 2 } }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }))

    const { wrapper } = await mountList()

    await wrapper.find('button[aria-label="Hapus Kopi Kala POS"]').trigger('click')
    const dialog = document.body.querySelector('[role="dialog"]')
    expect(dialog).not.toBeNull()
    expect(dialog.textContent).toContain('Kopi Kala POS')

    dialog.querySelector('.confirm-delete').click()
    await flushPromises()

    // Baris langsung hilang, DELETE belum dipanggil, toast Urungkan tersedia
    expect(wrapper.findAll('tbody tr')).toHaveLength(1)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const toastState = useToast()
    expect(toastState.toasts.value[0].action.label).toBe('Urungkan')

    // Setelah 6 detik tanpa diurungkan, DELETE dipanggil
    await vi.advanceTimersByTimeAsync(6000)
    await flushPromises()

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/admin\/projects\/2$/)
    expect(fetchMock.mock.calls[1][1].method).toBe('DELETE')

    wrapper.unmount()
  })

  it('menekan Urungkan memulihkan proyek ke daftar dan membatalkan DELETE', async () => {
    vi.useFakeTimers()
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, { data: PROJECTS, meta: { current_page: 1, last_page: 1, total: 2 } }),
    )

    const { wrapper } = await mountList()

    await wrapper.find('button[aria-label="Hapus Gatra Tiket"]').trigger('click')
    document.body.querySelector('.confirm-delete').click()
    await flushPromises()

    expect(wrapper.findAll('tbody tr')).toHaveLength(1)

    const toastState = useToast()
    toastState.runAction(toastState.toasts.value[0])
    await flushPromises()

    expect(wrapper.findAll('tbody tr')).toHaveLength(2)
    expect(wrapper.findAll('tbody tr')[0].text()).toContain('Gatra Tiket')

    await vi.advanceTimersByTimeAsync(6000)
    await flushPromises()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('memulihkan proyek dan menampilkan toast error bila DELETE gagal', async () => {
    vi.useFakeTimers()
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(200, { data: PROJECTS, meta: { current_page: 1, last_page: 1, total: 2 } }),
      )
      .mockResolvedValueOnce(jsonResponse(500, { message: 'Gagal menghapus' }))

    const { wrapper } = await mountList()

    await wrapper.find('button[aria-label="Hapus Kopi Kala POS"]').trigger('click')
    document.body.querySelector('.confirm-delete').click()
    await flushPromises()

    expect(wrapper.findAll('tbody tr')).toHaveLength(1)

    await vi.advanceTimersByTimeAsync(6000)
    await flushPromises()

    expect(wrapper.findAll('tbody tr')).toHaveLength(2)
    expect(
      useToast().toasts.value.some(
        (t) => t.bad && t.text.includes('Terjadi kesalahan pada server'),
      ),
    ).toBe(true)
    wrapper.unmount()
  })

  it('drag-and-drop proyek unggulan mengirim PATCH /admin/projects/reorder', async () => {
    const twoFeatured = [
      PROJECTS[0],
      { ...PROJECTS[1], status: 'published', featured: true, sort_order: 1 },
    ]
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(200, { data: twoFeatured, meta: { current_page: 1, last_page: 1, total: 2 } }),
      )
      .mockResolvedValueOnce(jsonResponse(200, { data: [twoFeatured[1], twoFeatured[0]] }))

    const { wrapper } = await mountList()
    const rows = wrapper.findAll('tbody tr')
    expect(rows[0].attributes('draggable')).toBe('true')

    await rows[0].trigger('dragstart')
    await rows[1].trigger('dragover')
    await rows[1].trigger('drop')
    await flushPromises()

    expect(fetchMock.mock.calls[1][0]).toMatch(/\/admin\/projects\/reorder$/)
    expect(fetchMock.mock.calls[1][1].method).toBe('PATCH')
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ ids: [2, 1] })
    expect(wrapper.findAll('tbody tr')[0].text()).toContain('Kopi Kala POS')
    expect(useToast().toasts.value[0].text).toBe('Urutan karya pilihan disimpan')
  })
})
