import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { routes } from '@/router/routes'
import {
  PREVIEW_ESCAPE,
  PREVIEW_FOCUS,
  PREVIEW_MESSAGE,
  PREVIEW_READY,
  PREVIEW_THEME,
} from '@/composables/usePageContent'
import PagePreview from '../PagePreview.vue'

const origin = window.location.origin

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (cb) => {
    queueMicrotask(cb)
    return 1
  })
  vi.stubGlobal('cancelAnimationFrame', () => {})
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify({ data: [{ slug: 'fathin' }] }))),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
  document.documentElement.style.overflow = ''
})

async function mountPreview(props) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push('/')
  const wrapper = mount(PagePreview, {
    props: { pageKey: 'home', route: 'home', content: { hero: { lede: 'A' } }, ...props },
    global: { plugins: [router] },
    attachTo: document.body,
  })
  await flushPromises()
  const frame = wrapper.find('iframe').element
  const post = vi.spyOn(frame.contentWindow, 'postMessage')
  const ready = (source = frame.contentWindow, from = origin) =>
    window.dispatchEvent(
      new MessageEvent('message', { origin: from, source, data: { type: PREVIEW_READY } }),
    )
  return { wrapper, frame, post, ready }
}

describe('PagePreview', () => {
  it('memuat halaman publik asli dalam mode ?preview', async () => {
    const { frame } = await mountPreview()
    expect(frame.getAttribute('src')).toBe('/?preview')
  })

  it('halaman detail memakai slug anggota pertama', async () => {
    const { frame } = await mountPreview({ pageKey: 'member-detail', route: 'member-detail' })
    expect(frame.getAttribute('src')).toBe('/team/fathin?preview')
  })

  it('mengirim isian setelah halaman siap, lalu setiap kali isian berubah', async () => {
    const { wrapper, post, ready } = await mountPreview()
    expect(post).not.toHaveBeenCalled()

    ready()
    await flushPromises()
    expect(post).toHaveBeenCalledWith(
      { type: PREVIEW_MESSAGE, key: 'home', content: { hero: { lede: 'A' } } },
      origin,
    )

    await wrapper.setProps({ content: { hero: { lede: 'B' } } })
    await flushPromises()
    expect(post).toHaveBeenLastCalledWith(
      { type: PREVIEW_MESSAGE, key: 'home', content: { hero: { lede: 'B' } } },
      origin,
    )
  })

  it('mengabaikan sinyal siap dari jendela atau origin lain', async () => {
    const { post, ready } = await mountPreview()
    ready(window)
    ready(undefined, 'https://jahat.test')
    await flushPromises()
    expect(post).not.toHaveBeenCalled()
  })

  it('klik teks di pratinjau diteruskan sebagai focus-field (E9-19)', async () => {
    const { wrapper, frame } = await mountPreview()
    const send = (data, source = frame.contentWindow, from = origin) =>
      window.dispatchEvent(new MessageEvent('message', { origin: from, source, data }))

    send({ type: PREVIEW_FOCUS, key: 'home', path: 'hero.lede' })
    send({ type: PREVIEW_FOCUS, key: 'global', path: 'footer.items.0.title' })
    // Ditolak: kunci tak dikenal, jalur aneh, jendela lain, origin lain.
    send({ type: PREVIEW_FOCUS, key: 'rahasia', path: 'hero.lede' })
    send({ type: PREVIEW_FOCUS, key: 'home', path: 'hero"><img' })
    send({ type: PREVIEW_FOCUS, key: 'home', path: 'hero.lede' }, window)
    send({ type: PREVIEW_FOCUS, key: 'home', path: 'hero.lede' }, undefined, 'https://jahat.test')

    expect(wrapper.emitted('focus-field')).toEqual([
      [{ key: 'home', path: 'hero.lede' }],
      [{ key: 'global', path: 'footer.items.0.title' }],
    ])
  })

  it('tombol tema dan ukuran hanya mengubah pratinjau', async () => {
    const { wrapper, post, ready } = await mountPreview()
    ready()
    const before = document.documentElement.getAttribute('data-theme')
    await wrapper.find('button[aria-label^="Pratinjau tema"]').trigger('click')
    expect(post).toHaveBeenCalledWith({ type: PREVIEW_THEME, theme: 'dark' }, origin)
    expect(document.documentElement.getAttribute('data-theme')).toBe(before)

    const desktop = wrapper.findAll('.seg button').find((b) => b.text() === 'Desktop')
    await desktop.trigger('click')
    expect(desktop.attributes('aria-pressed')).toBe('true')
    expect(wrapper.find('iframe').attributes('style')).toContain('width: 1280px')
  })

  describe('layar penuh (E9-23)', () => {
    const toggle = (wrapper) => wrapper.find('button.full')
    const esc = () =>
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))

    it('tombol Layar penuh membuka overlay, mengunci scroll, dan memindah fokus', async () => {
      const { wrapper, frame } = await mountPreview()
      const button = toggle(wrapper)
      expect(button.attributes('aria-pressed')).toBe('false')
      expect(button.attributes('aria-label')).toBe('Layar penuh')

      await button.trigger('click')
      await flushPromises()
      const root = wrapper.find('.preview')
      expect(root.classes()).toContain('fullscreen')
      expect(root.attributes('role')).toBe('dialog')
      expect(root.attributes('aria-label')).toBe('Pratinjau layar penuh')
      expect(button.attributes('aria-pressed')).toBe('true')
      expect(button.attributes('aria-label')).toBe('Keluar layar penuh')
      expect(document.activeElement).toBe(button.element)
      expect(document.documentElement.style.overflow).toBe('hidden')
      // Iframe yang sama tetap dipakai (tidak dimuat ulang).
      expect(wrapper.find('iframe').element).toBe(frame)
      expect(wrapper.find('button[aria-label="Tutup pratinjau"]').exists()).toBe(false)

      await button.trigger('click')
      await flushPromises()
      expect(root.classes()).not.toContain('fullscreen')
      expect(document.documentElement.style.overflow).toBe('')
      expect(document.activeElement).toBe(button.element)
      expect(wrapper.emitted('fullscreen')).toEqual([[true], [false]])
    })

    it('Tab berputar di dalam layar penuh', async () => {
      const { wrapper } = await mountPreview()
      const guards = () => wrapper.findAll('.preview > [tabindex="0"]')
      expect(guards()).toHaveLength(0)

      await toggle(wrapper).trigger('click')
      await flushPromises()
      const focused = vi.fn()
      wrapper.element.addEventListener('focusin', focused)
      guards()[1].element.focus()
      expect(document.activeElement).toBe(wrapper.find('.seg button').element)
      guards()[0].element.focus()
      expect(document.activeElement).toBe(wrapper.find('iframe').element)
      // Penjaga lalu tujuannya, dua kali. Lebih dari itu berarti kedua penjaga saling memanggil.
      expect(focused.mock.calls.length).toBeLessThanOrEqual(4)
    })

    it('Esc keluar dari layar penuh; listener dilepas setelahnya', async () => {
      const { wrapper } = await mountPreview()
      const add = vi.spyOn(window, 'addEventListener')
      const remove = vi.spyOn(window, 'removeEventListener')
      await toggle(wrapper).trigger('click')
      await flushPromises()
      const handler = add.mock.calls.find(([type]) => type === 'keydown')[1]

      esc()
      await flushPromises()
      expect(wrapper.find('.preview').classes()).not.toContain('fullscreen')
      expect(toggle(wrapper).attributes('aria-pressed')).toBe('false')
      expect(remove).toHaveBeenCalledWith('keydown', handler, true)
      expect(wrapper.emitted('close')).toBeUndefined()
    })

    it('mode HP/Desktop tetap bisa diganti di layar penuh', async () => {
      const { wrapper } = await mountPreview()
      await toggle(wrapper).trigger('click')
      const desktop = wrapper.findAll('.seg button').find((b) => b.text() === 'Desktop')
      await desktop.trigger('click')
      expect(wrapper.find('iframe').attributes('style')).toContain('width: 1280px')
      expect(wrapper.find('.preview').classes()).toContain('fullscreen')
    })

    it('Esc yang ditekan di dalam iframe juga keluar dari layar penuh', async () => {
      const { wrapper, frame } = await mountPreview()
      await toggle(wrapper).trigger('click')
      await flushPromises()
      const send = (source) =>
        window.dispatchEvent(
          new MessageEvent('message', { origin, source, data: { type: PREVIEW_ESCAPE } }),
        )
      send(window)
      await flushPromises()
      expect(wrapper.find('.preview').classes()).toContain('fullscreen')

      send(frame.contentWindow)
      await flushPromises()
      expect(wrapper.find('.preview').classes()).not.toContain('fullscreen')
      expect(document.activeElement).toBe(toggle(wrapper).element)
    })

    it('layar lebar: langsung Desktop selebar layar, lalu kembali ke ukuran semula', async () => {
      vi.stubGlobal('matchMedia', () => ({ matches: true }))
      let resize
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(callback) {
            resize = (width) => callback([{ contentRect: { width, height: 900 } }])
          }
          observe() {}
          disconnect() {}
        },
      )
      const { wrapper } = await mountPreview()
      const style = () => wrapper.find('iframe').attributes('style')
      resize(400)
      await flushPromises()
      expect(style()).toContain('width: 390px')

      await toggle(wrapper).trigger('click')
      resize(1888)
      await flushPromises()
      expect(style()).toContain('width: 1888px')
      expect(style()).toContain('scale(1)')

      // Layar yang lebih sempit dari 1280px tetap diperkecil agar muat.
      resize(640)
      await flushPromises()
      expect(style()).toContain('width: 1280px')
      expect(style()).toContain('scale(0.5)')

      esc()
      resize(400)
      await flushPromises()
      expect(style()).toContain('width: 390px')
    })

    it('klik-untuk-ubah dari layar penuh keluar dulu, lalu meneruskan focus-field', async () => {
      const { wrapper, frame } = await mountPreview()
      await toggle(wrapper).trigger('click')
      await flushPromises()
      window.dispatchEvent(
        new MessageEvent('message', {
          origin,
          source: frame.contentWindow,
          data: { type: PREVIEW_FOCUS, key: 'home', path: 'hero.lede' },
        }),
      )
      await flushPromises()
      expect(wrapper.find('.preview').classes()).not.toContain('fullscreen')
      expect(wrapper.emitted('focus-field')).toEqual([[{ key: 'home', path: 'hero.lede' }]])
      expect(document.documentElement.style.overflow).toBe('')
    })

    it('dilepas saat komponen ditutup ketika masih layar penuh', async () => {
      const { wrapper } = await mountPreview()
      await toggle(wrapper).trigger('click')
      await flushPromises()
      wrapper.unmount()
      expect(document.documentElement.style.overflow).toBe('')
    })
  })
})
