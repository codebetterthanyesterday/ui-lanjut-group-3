import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import RevisionPanel from '../RevisionPanel.vue'

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const REVISIONS = [
  {
    id: 5,
    content: { hero: { lede: 'B' } },
    published_at: '2026-12-09T07:00:00Z',
    published_by: 'Admin',
  },
  {
    id: 4,
    content: { hero: { lede: 'A' } },
    published_at: '2026-12-08T07:00:00Z',
    published_by: 'Yudi',
  },
]

let fetchMock

beforeEach(() => {
  fetchMock = vi.fn(async () => json(200, { data: REVISIONS }))
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

async function mountPanel(props = {}) {
  const wrapper = mount(RevisionPanel, {
    props: { pageKey: 'home', published: { hero: { lede: 'B' } }, ...props },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

describe('RevisionPanel', () => {
  it('menampilkan revisi terbaru dulu dengan penerbit dan tanda versi terbit', async () => {
    const wrapper = await mountPanel()
    expect(String(fetchMock.mock.calls[0][0])).toContain('/admin/pages/home/revisions')
    const items = wrapper.findAll('li')
    expect(items.map((li) => li.find('b').text())).toEqual(['Revisi 2 Sedang terbit', 'Revisi 1'])
    expect(items[1].text()).toContain('oleh Yudi')
    expect(items[0].find('time').attributes('datetime')).toBe('2026-12-09T07:00:00Z')
  })

  it('tanda Sedang terbit mengikuti isi, bukan urutan', async () => {
    const wrapper = await mountPanel({ published: { hero: { lede: 'A' } } })
    expect(wrapper.findAll('li')[1].text()).toContain('Sedang terbit')
    expect(wrapper.findAll('li')[0].text()).not.toContain('Sedang terbit')
  })

  it('Pulihkan mengirim revisinya ke induk, dan dinonaktifkan saat editor sibuk', async () => {
    const wrapper = await mountPanel()
    await wrapper.find('button[aria-label="Pulihkan revisi 1 ke draf"]').trigger('click')
    expect(wrapper.emitted('restore')[0][0].id).toBe(4)

    await wrapper.setProps({ busy: true })
    expect(wrapper.find('.restore').attributes('disabled')).toBeDefined()
  })

  it('galat memuat bisa dicoba lagi', async () => {
    fetchMock.mockImplementationOnce(async () => json(500, {}))
    const wrapper = await mountPanel()
    expect(wrapper.text()).toContain('Gagal memuat riwayat')
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Coba lagi')
      .trigger('click')
    await flushPromises()
    expect(wrapper.findAll('li')).toHaveLength(2)
  })

  it('tanpa revisi menampilkan keadaan kosong', async () => {
    fetchMock.mockImplementation(async () => json(200, { data: [] }))
    const wrapper = await mountPanel()
    expect(wrapper.text()).toContain('Belum ada revisi')
  })

  it('ditutup lewat tombol X, Esc, atau klik latar', async () => {
    const wrapper = await mountPanel()
    await wrapper.find('button[aria-label="Tutup riwayat"]').trigger('click')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await wrapper.find('.scrim').trigger('click')
    await wrapper.find('.panel').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(3)
  })
})
