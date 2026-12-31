import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { mergeContent } from '@/composables/usePageContent'
import { getDefaults } from '@/content'
import { clone } from '@/content/diff'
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

  it('Pulihkan nonaktif dengan alasan bila isi revisi sama dengan form', async () => {
    const wrapper = await mountPanel({
      current: mergeContent(getDefaults('home'), REVISIONS[1].content),
    })
    const restore = wrapper.find('button[aria-label="Pulihkan revisi 1 ke draf"]')
    expect(restore.attributes('aria-disabled')).toBe('true')
    expect(restore.text()).toContain('Isi revisi ini sama dengan draf sekarang.')
    await restore.trigger('click')
    expect(wrapper.emitted('restore')).toBeUndefined()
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

  it('Tab berputar di dalam panel dan fokus kembali ke pembukanya setelah ditutup', async () => {
    const trigger = document.createElement('button')
    document.body.append(trigger)
    trigger.focus()
    const wrapper = await mountPanel()
    expect(document.activeElement).toBe(wrapper.find('.panel').element)

    const [before, after] = wrapper.findAll('.scrim > [tabindex="0"]')
    after.element.focus()
    expect(document.activeElement.getAttribute('aria-label')).toBe('Tutup riwayat')
    before.element.focus()
    expect(document.activeElement.className).toContain('restore')

    wrapper.unmount()
    await flushPromises()
    expect(document.activeElement).toBe(trigger)
  })

  describe('Bandingkan (E9-20)', () => {
    const draft = (lede) => {
      const form = clone(getDefaults('home'))
      form.hero.lede = lede
      return form
    }
    const compare = (wrapper, n) =>
      wrapper
        .find(`button[aria-label="Bandingkan revisi ${n} dengan draf sekarang"]`)
        .trigger('click')

    it('hanya isian yang berbeda tampil, sebelum (Revisi) dan sesudah (Sekarang)', async () => {
      const wrapper = await mountPanel({ current: draft('B') })
      await compare(wrapper, 1)

      expect(wrapper.find('h3').text()).toBe('Revisi 1 vs draf sekarang')
      expect(wrapper.find('.list').exists()).toBe(false)
      const rows = wrapper.findAll('.diffs li')
      expect(rows).toHaveLength(1)
      expect(rows[0].find('.where').text()).toContain('Hero')
      expect(rows[0].find('.where').text()).toContain('Kalimat pembuka')
      expect(rows[0].find('.before p').text()).toBe('A')
      expect(rows[0].find('.after p').text()).toBe('B')
      expect(document.activeElement.textContent).toContain('Kembali ke riwayat')
    })

    it('Pulihkan isian ini mengirim jalur dan nilai revisi; isian hilang setelah dipulihkan', async () => {
      const wrapper = await mountPanel({ current: draft('B') })
      await compare(wrapper, 1)
      await wrapper.find('.restore-field').trigger('click')

      expect(wrapper.emitted('restore-field')[0][0]).toEqual({
        path: 'hero.lede',
        value: 'A',
        label: 'Kalimat pembuka',
      })
      await wrapper.setProps({ current: draft('A') })
      expect(wrapper.find('.diffs').exists()).toBe(false)
      expect(wrapper.text()).toContain('Tidak ada perbedaan')
    })

    it('revisi yang sama dengan draf menampilkan keadaan Tidak ada perbedaan', async () => {
      const wrapper = await mountPanel({ current: draft('B') })
      await compare(wrapper, 2)
      expect(wrapper.find('.same').text()).toContain('Tidak ada perbedaan')
      expect(wrapper.find('.same').text()).toContain('sama dengan draf sekarang')
      expect(wrapper.find('.restore-all').exists()).toBe(false)
    })

    it('Pulihkan semua mengirim revisinya, dan tombol dinonaktifkan saat editor sibuk', async () => {
      const wrapper = await mountPanel({ current: draft('B') })
      await compare(wrapper, 1)
      await wrapper.find('.restore-all').trigger('click')
      expect(wrapper.emitted('restore')[0][0].id).toBe(4)

      await wrapper.setProps({ busy: true })
      expect(wrapper.find('.restore-field').attributes('disabled')).toBeDefined()
      expect(wrapper.find('.restore-all').attributes('disabled')).toBeDefined()
    })

    it('Kembali ke riwayat dan Esc kembali ke daftar tanpa menutup panel', async () => {
      const wrapper = await mountPanel({ current: draft('B') })
      await compare(wrapper, 1)
      await wrapper.find('.back').trigger('click')
      expect(wrapper.findAll('.list li')).toHaveLength(2)
      expect(document.activeElement.getAttribute('aria-label')).toBe(
        'Bandingkan revisi 1 dengan draf sekarang',
      )

      await compare(wrapper, 1)
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      await flushPromises()
      expect(wrapper.find('.list').exists()).toBe(true)
      expect(wrapper.emitted('close')).toBeUndefined()
    })
  })
})
