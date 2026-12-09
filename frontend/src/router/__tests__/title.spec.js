import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { formatTitle, installDocumentTitle } from '@/router/title'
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
        Promise.resolve(json({ data: { content: { identity: { name: 'Studio Baru' } } } })),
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
