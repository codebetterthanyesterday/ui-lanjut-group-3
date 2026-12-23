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
    const wrapper = mount(MediaView)
    await flushPromises()
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/admin\/media$/)
    expect(wrapper.findAll('.media-grid li')).toHaveLength(2)

    await wrapper.find('input[type="search"]').setValue('gatra')
    expect(wrapper.findAll('.media-grid li')).toHaveLength(1)
    expect(wrapper.find('.media-grid img').attributes('alt')).toBe('Layar Gatra')

    await wrapper.find('input[type="search"]').setValue('tidak ada')
    expect(wrapper.text()).toContain('Tidak ada berkas yang cocok.')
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
