import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import {
  DEFAULT_SHARE_IMAGE,
  absoluteUrl,
  formatTitle,
  installDocumentTitle,
  resolveSeo,
  setMetaTags,
  setRouteImage,
  setRouteSeo,
} from '@/router/title'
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
    expect(resolveSeo({ routeTitle: 'Tim', global })).toMatchObject({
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
    ).toMatchObject({ title: 'Tim kami', description: 'Bawaan situs.' })
  })

  it('SEO proyek menang atas SEO halaman, lalu jatuh ke judul dan ringkasan proyek', () => {
    const global = { identity: { name: 'Studio' }, seo: { description: 'Bawaan situs.' } }
    const page = { seo: { title: 'Semua karya', description: 'Deskripsi halaman.' } }
    const project = { title: 'Gatra Tiket', summary: 'Tiket acara komunitas.' }
    const seo = { seo_title: 'Tiket tanpa ribet', seo_description: 'Beli tiket 3 langkah.' }

    expect(resolveSeo({ page, global, entity: { ...project, ...seo } })).toMatchObject({
      title: 'Tiket tanpa ribet',
      description: 'Beli tiket 3 langkah.',
    })
    expect(resolveSeo({ page, global, entity: project })).toMatchObject({
      title: 'Semua karya',
      description: 'Deskripsi halaman.',
    })
    expect(
      resolveSeo({ routeTitle: 'Detail Proyek', global, entity: { ...project, seo_title: ' ' } }),
    ).toMatchObject({ title: 'Gatra Tiket · Studio', description: 'Tiket acara komunitas.' })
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

describe('gambar berbagi / Open Graph (E10-04)', () => {
  const global = { identity: { name: 'Studio' }, seo: { description: 'Bawaan.' } }
  const img = (url, alt = '') => ({ url, alt })

  it('urutan: SEO halaman -> gambar entitas -> SEO Global -> gambar merek bawaan', () => {
    const globalImg = { ...global, seo: { ...global.seo, image: img('/g.png', 'Global') } }
    const page = { seo: { image: img('https://cdn.test/p.png', 'Halaman') } }
    const cover = { url: '/storage/sampul.jpg', alt: 'Sampul', width: 1600, height: 900 }

    expect(resolveSeo({ page, entityImage: cover, global: globalImg }).image.url).toBe(
      'https://cdn.test/p.png',
    )
    expect(
      resolveSeo({ page: { seo: { image: img('  ') } }, entityImage: cover, global: globalImg })
        .image,
    ).toEqual({ url: '/storage/sampul.jpg', alt: 'Sampul', width: 1600, height: 900 })
    expect(resolveSeo({ global: globalImg }).image).toMatchObject({ url: '/g.png', alt: 'Global' })
    expect(resolveSeo({ routeTitle: 'Tim', global }).image).toEqual(DEFAULT_SHARE_IMAGE)
    // Alt kosong -> judul halaman.
    expect(
      resolveSeo({ routeTitle: 'Tim', page: { seo: { image: img('/x.png') } }, global }).image.alt,
    ).toBe('Tim · Studio')
  })

  it('absoluteUrl memakai origin untuk jalur situs', () => {
    expect(absoluteUrl('/og-default.png', 'https://3s.test')).toBe('https://3s.test/og-default.png')
    expect(absoluteUrl('http://localhost:8000/storage/a.jpg', 'https://3s.test')).toBe(
      'http://localhost:8000/storage/a.jpg',
    )
    expect(absoluteUrl('', 'https://3s.test')).toBe('')
  })

  it('setMetaTags memasang og/twitter, tidak menumpuk, dan menghapus nilai yang hilang', () => {
    const meta = (sel) => document.head.querySelectorAll(`meta[${sel}]`)
    const content = (sel) => meta(sel)[0]?.getAttribute('content')
    // Duplikat dari index.html dirapikan.
    for (let i = 0; i < 2; i++) {
      const tag = document.createElement('meta')
      tag.setAttribute('property', 'og:image')
      tag.setAttribute('content', '/og-default.png')
      document.head.appendChild(tag)
    }
    setMetaTags(document, {
      title: 'Gatra',
      description: 'Tiket',
      image: { url: '/storage/a.jpg', alt: 'Sampul', width: 1600, height: 900 },
      url: 'http://localhost:3000/projects/gatra',
      type: 'article',
    })
    expect(meta('property="og:image"')).toHaveLength(1)
    expect(content('property="og:image"')).toBe(`${window.location.origin}/storage/a.jpg`)
    expect(content('property="og:image:alt"')).toBe('Sampul')
    expect(content('property="og:image:width"')).toBe('1600')
    expect(content('property="og:type"')).toBe('article')
    expect(content('property="og:url"')).toBe('http://localhost:3000/projects/gatra')
    expect(content('name="twitter:card"')).toBe('summary_large_image')
    expect(content('name="twitter:image"')).toBe(`${window.location.origin}/storage/a.jpg`)

    setMetaTags(document, { title: 'Tim', description: 'Kami', image: { url: '/g.png', alt: 'G' } })
    expect(meta('property="og:image:width"')).toHaveLength(0)
    expect(content('property="og:type"')).toBe('website')
    expect(meta('property="og:image"')).toHaveLength(1)
  })

  it('gambar dan SEO entitas dari halaman detail dipakai lalu direset saat pindah rute', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(json({ data: { content: {} } }))),
    )
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', name: 'home', component: { render: () => null } },
        { path: '/projects/:slug', name: 'project-detail', component: { render: () => null } },
      ],
    })
    installDocumentTitle(router, document)
    const og = () =>
      document.head.querySelector('meta[property="og:image"]').getAttribute('content')

    await router.push('/projects/gatra')
    setRouteImage({ url: '/storage/sampul.jpg', alt: 'Sampul' })
    setRouteSeo({ title: 'Gatra Tiket', seo_title: 'Tiket tanpa ribet' })
    await flushPromises()
    expect(document.title).toBe('Tiket tanpa ribet')
    expect(og()).toBe(`${window.location.origin}/storage/sampul.jpg`)
    expect(document.head.querySelector('meta[property="og:type"]').getAttribute('content')).toBe(
      'article',
    )

    await router.push('/')
    await flushPromises()
    expect(document.title).toBe("3's Studio")
    expect(og()).toBe(`${window.location.origin}/og-default.png`)
  })
})
