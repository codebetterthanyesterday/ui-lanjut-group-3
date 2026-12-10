import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { formatTitle, installDocumentTitle, resolveSeo, setMetaTags } from '@/router/title'
import { resetPageContent } from '@/composables/usePageContent'

const json = (body) =>
  new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } })

beforeEach(() => resetPageContent())
afterEach(() => vi.unstubAllGlobals())

describe('judul tab browser', () => {
  it('menggabungkan judul halaman dan nama situs', () => {
    expect(formatTitle('Tim', "3's Studio")).toBe("Tim · 3's Studio")
    expect(formatTitle('', "3's Studio")).toBe("3's Studio")
  })

  it('memakai nama situs dari konten Global yang terbit', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          json({ data: { content: { identity: { name: 'Studio Baru' }, seo: { title: '' } } } }),
        ),
      ),
    )
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: { render: () => null } },
        { path: '/team', meta: { title: 'Tim' }, component: { render: () => null } },
      ],
    })
    const doc = { title: '' }
    installDocumentTitle(router, doc)

    await router.push('/')
    await flushPromises()
    expect(doc.title).toBe('Studio Baru')

    await router.push('/team')
    await flushPromises()
    expect(doc.title).toBe('Tim · Studio Baru')
  })

  it('halaman admin tidak memanggil API konten', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/admin/login', meta: { title: 'Masuk' }, component: { render: () => null } },
      ],
    })
    const doc = { title: '' }
    installDocumentTitle(router, doc)

    await router.push('/admin/login')
    await flushPromises()

    expect(fetchMock).not.toHaveBeenCalled()
    expect(doc.title).toBe("Masuk · 3's Studio")
  })
})

describe('SEO per halaman (E9-16)', () => {
  it('judul SEO halaman dipakai apa adanya, deskripsi jatuh ke bawaan Global', () => {
    const global = { identity: { name: 'Studio' }, seo: { description: 'Bawaan situs.' } }
    expect(resolveSeo({ routeTitle: 'Tim', global })).toEqual({
      title: 'Tim · Studio',
      description: 'Bawaan situs.',
    })
    const withSeoTitle = { ...global, seo: { ...global.seo, title: 'Studio | Portofolio' } }
    expect(resolveSeo({ routeTitle: 'Tim', global: withSeoTitle }).title).toBe(
      'Tim · Studio | Portofolio',
    )
    expect(
      resolveSeo({
        routeTitle: 'Tim',
        page: { seo: { title: 'Tim kami', description: '  ' } },
        global,
      }),
    ).toEqual({ title: 'Tim kami', description: 'Bawaan situs.' })
  })

  it('setMetaTags membuat tag sekali lalu memperbaruinya', () => {
    setMetaTags(document, { title: 'A', description: 'Satu' })
    setMetaTags(document, { title: 'B', description: 'Dua' })
    const tags = document.head.querySelectorAll('meta[name="description"]')
    expect(tags).toHaveLength(1)
    expect(tags[0].getAttribute('content')).toBe('Dua')
    expect(document.head.querySelector('meta[property="og:title"]').getAttribute('content')).toBe(
      'B',
    )
  })

  it('judul tab dan meta description mengikuti konten terbit halaman', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url) => {
        const key = String(url).match(/\/pages\/([\w-]+)$/)?.[1]
        const content = {
          global: { seo: { description: 'Deskripsi situs.' } },
          team: { seo: { title: 'Kenalan dengan tim', description: 'Enam orang, satu studio.' } },
        }[key]
        return Promise.resolve(json({ data: { content: content ?? {} } }))
      }),
    )
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', name: 'home', meta: { title: 'Beranda' }, component: { render: () => null } },
        { path: '/team', name: 'team', meta: { title: 'Tim' }, component: { render: () => null } },
      ],
    })
    installDocumentTitle(router, document)
    const description = () =>
      document.head.querySelector('meta[name="description"]').getAttribute('content')

    await router.push('/')
    await flushPromises()
    expect(document.title).toBe("Beranda · 3's Studio")
    expect(description()).toBe('Deskripsi situs.')

    await router.push('/team')
    await flushPromises()
    expect(document.title).toBe('Kenalan dengan tim')
    expect(description()).toBe('Enam orang, satu studio.')
  })
})
