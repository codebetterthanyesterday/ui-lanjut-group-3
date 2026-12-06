import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { routes } from '@/router/routes'
import { setAuthToken } from '@/composables/useApi'
import { useToast } from '@/composables/useToast'
import MemberListView from '../MemberListView.vue'

const MEMBERS = [
  {
    id: 1,
    slug: 'fathin',
    name: 'Fathin Abrar',
    role: 'Fullstack Developer',
    role_key: 'fullstack',
    city: 'Bandung',
    tone: 'lime',
    available: true,
    sort_order: 0,
    project_count: 3,
    skills: [{ name: 'Vue.js', level: 88 }],
  },
  {
    id: 2,
    slug: 'deopatria',
    name: 'Deopatria',
    role: 'Frontend Developer',
    role_key: 'frontend',
    city: 'Yogyakarta',
    tone: 'sage',
    available: false,
    sort_order: 1,
    project_count: 1,
    skills: [{ name: 'CSS', level: 80 }],
  },
]

function jsonResponse(status, body) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

async function mountList() {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push('/admin/members')
  await router.isReady()
  const wrapper = mount(MemberListView, { global: { plugins: [router] } })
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
  vi.useRealTimers()
  setAuthToken(null)
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('MemberListView', () => {
  it('memuat daftar anggota, menampilkan status, dan tautan aksi', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: MEMBERS }))
    const { wrapper } = await mountList()

    const rows = wrapper.findAll('tbody tr')
    expect(rows).toHaveLength(2)
    expect(rows[0].text()).toContain('Fathin Abrar')
    expect(rows[0].text()).toContain('Tersedia')
    expect(rows[1].text()).toContain('Sibuk')
    expect(rows[0].find('a[href="/admin/members/1"]').exists()).toBe(true)
    expect(rows[0].find('a[href="/team/fathin"]').exists()).toBe(true)
  })

  it('menyaring anggota dengan pencarian dan filter peran/ketersediaan', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: MEMBERS }))
    const { wrapper } = await mountList()

    await wrapper.find('input[type="search"]').setValue('Deopatria')
    expect(wrapper.findAll('tbody tr')).toHaveLength(1)
    expect(wrapper.find('tbody tr').text()).toContain('Deopatria')

    await wrapper.find('input[type="search"]').setValue('')
    await wrapper.find('select[aria-label="Filter ketersediaan"]').setValue('available')
    expect(wrapper.findAll('tbody tr')).toHaveLength(1)
    expect(wrapper.find('tbody tr').text()).toContain('Fathin Abrar')
  })

  it('toggle switch mengubah status ketersediaan via PATCH dan menampilkan toast', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: MEMBERS }))
      .mockResolvedValueOnce(jsonResponse(200, { data: { ...MEMBERS[1], available: true } }))

    const { wrapper } = await mountList()
    const sw = wrapper.find('button[aria-label="Ketersediaan Deopatria"]')
    expect(sw.attributes('aria-checked')).toBe('false')

    await sw.trigger('click')
    await flushPromises()

    expect(fetchMock.mock.calls[1][0]).toMatch(/\/admin\/members\/2$/)
    expect(fetchMock.mock.calls[1][1].method).toBe('PATCH')
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ is_available: true })
    expect(wrapper.find('button[aria-label="Ketersediaan Deopatria"]').attributes('aria-checked')).toBe('true')
    expect(useToast().toasts.value[0].text).toContain('kini menerima proyek')
  })

  it('hapus anggota membuka AppModal, mendukung Urungkan, lalu memanggil DELETE setelah 6 detik', async () => {
    vi.useFakeTimers()
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: MEMBERS }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))

    const { wrapper } = await mountList()

    await wrapper.find('button[aria-label="Hapus Deopatria"]').trigger('click')
    const dialog = document.body.querySelector('[role="dialog"]')
    expect(dialog).not.toBeNull()
    expect(dialog.textContent).toContain('Deopatria')

    dialog.querySelector('.confirm-delete').click()
    await flushPromises()
    expect(wrapper.findAll('tbody tr')).toHaveLength(1)

    await vi.advanceTimersByTimeAsync(6000)
    await flushPromises()

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[1][1].method).toBe('DELETE')
    wrapper.unmount()
  })

  it('drag-and-drop baris anggota mengirim PATCH /admin/members/reorder dan menyimpan urutan baru', async () => {
    const reordered = [
      { ...MEMBERS[1], sort_order: 0 },
      { ...MEMBERS[0], sort_order: 1 },
    ]
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: MEMBERS }))
      .mockResolvedValueOnce(jsonResponse(200, { data: reordered }))

    const { wrapper } = await mountList()
    const rows = wrapper.findAll('tbody tr')
    expect(rows[0].attributes('draggable')).toBe('true')

    await rows[0].trigger('dragstart')
    await rows[1].trigger('dragover')
    await rows[1].trigger('drop')
    await flushPromises()

    expect(fetchMock.mock.calls[1][0]).toMatch(/\/admin\/members\/reorder$/)
    expect(fetchMock.mock.calls[1][1].method).toBe('PATCH')
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ ids: [2, 1] })
    expect(wrapper.findAll('tbody tr')[0].text()).toContain('Deopatria')
    expect(useToast().toasts.value[0].text).toBe('Urutan anggota disimpan')
  })
})
