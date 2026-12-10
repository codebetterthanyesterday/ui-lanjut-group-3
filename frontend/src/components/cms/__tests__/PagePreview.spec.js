import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { routes } from '@/router/routes'
import {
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
  document.body.innerHTML = ''
})

async function mountPreview(props) {
  const router = createRouter({ history: createMemoryHistory(), routes })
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
})
