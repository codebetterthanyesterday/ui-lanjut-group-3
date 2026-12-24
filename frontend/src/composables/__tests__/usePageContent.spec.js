import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import {
  PREVIEW_ESCAPE,
  PREVIEW_MESSAGE,
  PREVIEW_READY,
  PREVIEW_THEME,
  detectPreviewMode,
  mergeContent,
  receivePreviewMessage,
  resetPageContent,
  startPreviewListener,
  usePageContent,
} from '@/composables/usePageContent'
import { getDefaults } from '@/content'

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const published = (key, content) => json(200, { data: { key, content, published_at: null } })

let fetchMock

beforeEach(() => {
  resetPageContent()
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => vi.unstubAllGlobals())

describe('mergeContent', () => {
  const defaults = {
    hero: { title: 'Kami', lede: 'Bawaan', since: 2024 },
    stack: { items: ['Vue', 'Laravel'] },
  }

  it('memakai bawaan untuk isian yang belum pernah disimpan', () => {
    expect(mergeContent(defaults, { hero: { lede: 'Baru' } })).toEqual({
      hero: { title: 'Kami', lede: 'Baru', since: 2024 },
      stack: { items: ['Vue', 'Laravel'] },
    })
  })

  it('null berarti kembali ke bawaan, string kosong tetap dihormati', () => {
    const merged = mergeContent(defaults, { hero: { title: null, lede: '' } })
    expect(merged.hero.title).toBe('Kami')
    expect(merged.hero.lede).toBe('')
  })

  it('daftar diganti utuh, bukan digabung per indeks', () => {
    expect(mergeContent(defaults, { stack: { items: ['Figma'] } }).stack.items).toEqual(['Figma'])
    expect(mergeContent(defaults, { stack: { items: [] } }).stack.items).toEqual([])
  })

  it('mengabaikan isian tak dikenal dan jenis nilai yang salah', () => {
    const merged = mergeContent(defaults, {
      banner: { text: 'x' },
      hero: { since: 'dua ribu', extra: 1 },
      stack: { items: 'Vue' },
    })
    expect(merged).toEqual(defaults)
  })
})

describe('usePageContent', () => {
  it('banyak komponen memakai halaman yang sama, API dipanggil sekali', async () => {
    fetchMock.mockResolvedValue(published('global', { contact: { email: 'tim@example.test' } }))

    const header = usePageContent('global')
    const footer = usePageContent('global')
    await flushPromises()
    usePageContent('global')

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/pages\/global$/)
    expect(header.content.value.contact.email).toBe('tim@example.test')
    expect(footer.content.value.identity.name).toBe(getDefaults('global').identity.name)
    expect(footer.loaded.value).toBe(true)
  })

  it('sebelum data tiba dan saat API galat, situs memakai bawaan', async () => {
    fetchMock.mockResolvedValue(json(500, { message: 'Server Error' }))

    const { content, error, loaded } = usePageContent('home')
    expect(content.value).toEqual(getDefaults('home'))

    await flushPromises()
    expect(content.value).toEqual(getDefaults('home'))
    expect(error.value.status).toBe(500)
    expect(loaded.value).toBe(false)
  })

  it('setelah galat, pemakaian berikutnya mencoba lagi', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('offline'))
    usePageContent('team')
    await flushPromises()

    fetchMock.mockResolvedValueOnce(published('team', { intro: { lede: 'Pulih.' } }))
    const { content, error } = usePageContent('team')
    await flushPromises()

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(error.value).toBeNull()
    expect(content.value.intro.lede).toBe('Pulih.')
  })

  it('refresh memuat ulang konten terbit', async () => {
    fetchMock.mockResolvedValueOnce(published('about', {}))
    const { content, refresh } = usePageContent('about')
    await flushPromises()

    fetchMock.mockResolvedValueOnce(published('about', { intro: { manifesto: 'Terbit baru.' } }))
    await refresh()

    expect(content.value.intro.manifesto).toBe('Terbit baru.')
  })

  it('kunci yang salah ketik langsung ketahuan', () => {
    expect(() => usePageContent('beranda')).toThrow('tidak dikenal')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('mode pratinjau', () => {
  const origin = 'http://localhost:3000'
  const parent = { postMessage: vi.fn(), location: { pathname: '/admin/pages/home' } }

  function fakeWindow({ framed = true, search = '?preview', parentWin = parent } = {}) {
    const win = {
      location: { origin, search },
      parent: parentWin,
      document: { documentElement: { setAttribute: vi.fn() } },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }
    win.self = win
    win.top = framed ? parent : win
    return win
  }

  const message = (data, overrides = {}) => ({ origin, source: parent, data, ...overrides })

  it('hanya aktif di dalam iframe dengan ?preview', () => {
    expect(detectPreviewMode(fakeWindow())).toBe(true)
    expect(detectPreviewMode(fakeWindow({ framed: false }))).toBe(false)
    expect(detectPreviewMode(fakeWindow({ search: '' }))).toBe(false)
  })

  it('induk harus halaman admin di origin yang sama', () => {
    const publicParent = { location: { pathname: '/about' } }
    expect(detectPreviewMode(fakeWindow({ parentWin: publicParent }))).toBe(false)
    const crossOrigin = {
      get location() {
        throw new DOMException('Blocked', 'SecurityError')
      },
    }
    expect(detectPreviewMode(fakeWindow({ parentWin: crossOrigin }))).toBe(false)
  })

  it('pesan tema hanya mengubah tema iframe, nilai asing ditolak', () => {
    const win = fakeWindow()
    expect(receivePreviewMessage(message({ type: PREVIEW_THEME, theme: 'dark' }), win)).toBe(true)
    expect(win.document.documentElement.setAttribute).toHaveBeenCalledWith('data-theme', 'dark')
    expect(receivePreviewMessage(message({ type: PREVIEW_THEME, theme: 'neon' }), win)).toBe(false)
  })

  it('di luar editor tidak memasang listener apa pun', () => {
    const win = fakeWindow({ framed: false })
    startPreviewListener(win)
    expect(win.addEventListener).not.toHaveBeenCalled()
  })

  it('di dalam editor memasang listener dan memberi tahu editor bahwa siap', () => {
    const win = Object.assign(fakeWindow(), {
      document,
      MutationObserver,
      requestAnimationFrame: (cb) => setTimeout(cb),
      cancelAnimationFrame: clearTimeout,
    })
    const stop = startPreviewListener(win)

    expect(win.addEventListener).toHaveBeenCalledWith('message', expect.any(Function))
    expect(parent.postMessage).toHaveBeenCalledWith({ type: PREVIEW_READY }, origin)
    // Esc diteruskan ke editor, kecuali dialog halaman itu sendiri sedang terbuka.
    const onKeydown = win.addEventListener.mock.calls.find(([type]) => type === 'keydown')[1]
    const escapes = () =>
      parent.postMessage.mock.calls.filter(([data]) => data.type === PREVIEW_ESCAPE).length
    onKeydown({ key: 'a' })
    expect(escapes()).toBe(0)
    onKeydown({ key: 'Escape' })
    expect(escapes()).toBe(1)
    document.body.innerHTML = '<div aria-modal="true"></div>'
    onKeydown({ key: 'Escape' })
    expect(escapes()).toBe(1)
    document.body.innerHTML = ''
    // Klik-untuk-ubah (E9-19) ikut aktif: gaya sorotan dipasang, lalu dilepas saat berhenti.
    expect(document.querySelector('style[data-cms-preview]')).not.toBeNull()
    stop()
    expect(win.removeEventListener).toHaveBeenCalled()
    expect(document.querySelector('style[data-cms-preview]')).toBeNull()
  })

  it('draf dari editor langsung tampil, lalu null kembali ke konten terbit', async () => {
    fetchMock.mockResolvedValue(published('home', { hero: { lede: 'Terbit.' } }))
    const { content } = usePageContent('home')
    await flushPromises()
    const win = fakeWindow()

    const draft = { hero: { lede: 'Draf belum terbit.' } }
    expect(
      receivePreviewMessage(message({ type: PREVIEW_MESSAGE, key: 'home', content: draft }), win),
    ).toBe(true)
    expect(content.value.hero.lede).toBe('Draf belum terbit.')
    expect(content.value.hero.title_lead).toBe(getDefaults('home').hero.title_lead)

    receivePreviewMessage(message({ type: PREVIEW_MESSAGE, key: 'home', content: null }), win)
    expect(content.value.hero.lede).toBe('Terbit.')
  })

  it('menolak pesan dari origin lain, sumber lain, atau bentuk yang salah', () => {
    const { content } = usePageContent('home')
    const win = fakeWindow()
    const data = { type: PREVIEW_MESSAGE, key: 'home', content: { hero: { lede: 'Disusupi' } } }

    expect(receivePreviewMessage(message(data, { origin: 'https://jahat.test' }), win)).toBe(false)
    expect(receivePreviewMessage(message(data, { source: {} }), win)).toBe(false)
    expect(receivePreviewMessage(message({ ...data, type: 'lain' }), win)).toBe(false)
    expect(receivePreviewMessage(message({ ...data, key: 'blog' }), win)).toBe(false)
    expect(receivePreviewMessage(message({ ...data, content: 'teks' }), win)).toBe(false)
    expect(content.value.hero.lede).toBe(getDefaults('home').hero.lede)
  })
})
