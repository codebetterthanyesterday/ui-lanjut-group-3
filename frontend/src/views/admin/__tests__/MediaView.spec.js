import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { setAuthToken } from '@/composables/useApi'
import MediaView from '../MediaView.vue'

const FILES = [
  { id: 1, url: '/m/1.jpg', original_name: 'sampul.jpg', alt_text: 'Layar Gatra' },
  { id: 2, url: '/m/2.jpg', original_name: 'potret.jpg', alt_text: null },
]
const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

let fetchMock
beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  setAuthToken('token-admin')
})
afterEach(() => {
  setAuthToken(null)
  vi.unstubAllGlobals()
})

describe('Admin MediaView', () => {
  it('memuat pustaka dan mencari berdasarkan nama berkas atau teks alternatif', async () => {
    fetchMock.mockResolvedValue(json(200, { data: FILES }))
    const wrapper = mount(MediaView, { global: { stubs: { Teleport: true } } })
    await flushPromises()
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/admin\/media\?page=1$/)
    expect(wrapper.findAll('.media-grid li')).toHaveLength(2)

    vi.useFakeTimers()
    fetchMock.mockResolvedValue(json(200, { data: [FILES[0]] }))
    await wrapper.find('input[type="search"]').setValue('gatra')
    await vi.advanceTimersByTimeAsync(300)
    vi.useRealTimers()
    await flushPromises()
    expect(fetchMock.mock.calls.at(-1)[0]).toContain('search=gatra')
    expect(wrapper.findAll('.media-grid li')).toHaveLength(1)
    expect(wrapper.find('.media-grid li').text()).toContain('Layar Gatra')
  })

  it('memuat halaman berikutnya dan menampilkan tempat pemakaian di detail', async () => {
    const used = { ...FILES[0], mime_type: 'image/jpeg', size: 10 }
    used.usages = [{ type: 'project', id: 3, label: 'Sampul proyek "Gatra"', scope: 'active' }]
    fetchMock.mockResolvedValueOnce(json(200, { data: [used], meta: { total: 2, last_page: 2 } }))
    const wrapper = mount(MediaView, {
      global: { stubs: { Teleport: true, RouterLink: { template: '<a><slot /></a>' } } },
    })
    await flushPromises()
    expect(wrapper.text()).toContain('2 berkas')

    fetchMock.mockResolvedValueOnce(json(200, { data: FILES, meta: { total: 2, last_page: 2 } }))
    const more = wrapper.findAll('button').find((b) => b.text() === 'Muat lebih banyak')
    await more.trigger('click')
    await flushPromises()
    // Baris yang bergeser antarhalaman tidak tampil dua kali.
    expect(wrapper.findAll('.media-grid li')).toHaveLength(2)

    await wrapper.find('[aria-label="Buka detail sampul.jpg"]').trigger('click')
    expect(wrapper.find('[role="dialog"]').text()).toContain('Sampul proyek "Gatra"')
  })

  it('menampilkan keadaan kosong dan gagal', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { data: [] }))
    const empty = mount(MediaView)
    await flushPromises()
    expect(empty.text()).toContain('Belum ada media')

    fetchMock.mockResolvedValueOnce(json(500, {}))
    const failed = mount(MediaView)
    await flushPromises()
    expect(failed.text()).toContain('Gagal memuat media')
  })
})
