import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { routes } from '@/router/routes'
import { setAuthToken } from '@/composables/useApi'
import { useToast } from '@/composables/useToast'
import { PAGES } from '@/content'
import PageEditorView from '../PageEditorView.vue'
import PageListView from '../PageListView.vue'

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const record = (key, extra = {}) => ({
  key,
  draft: null,
  published: {},
  has_draft: false,
  published_at: null,
  updated_at: null,
  updated_by: null,
  ...extra,
})

let fetchMock
let calls

function route(handler) {
  fetchMock.mockImplementation(async (url, options = {}) => {
    const path = String(url).replace(/^.*\/api/, '')
    const body = options.body ? JSON.parse(options.body) : null
    calls.push({ path, method: options.method ?? 'GET', body })
    if (path.startsWith('/members')) return json(200, { data: [] })
    return handler(path, options.method ?? 'GET', body)
  })
}

async function mountView(component, path, props = {}) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push(path)
  await router.isReady()
  const wrapper = mount(component, {
    props,
    global: { plugins: [router] },
    attachTo: document.body,
  })
  await flushPromises()
  return { wrapper, router }
}

beforeEach(() => {
  calls = []
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  setAuthToken('token-admin')
  useToast().toasts.value = []
})

afterEach(() => {
  setAuthToken(null)
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('PageEditorView', () => {
  it.each(PAGES.map((page) => [page.key, page]))(
    'membangkitkan form %s dari skema: satu fieldset per seksi',
    async (key, page) => {
      route(() => json(200, { data: record(key) }))
      const { wrapper } = await mountView(PageEditorView, `/admin/pages/${key}`, { pageKey: key })

      expect(wrapper.find('h1').text()).toBe(page.label)
      const legends = wrapper.findAll('legend').map((legend) => legend.text())
      for (const section of Object.values(page.sections)) expect(legends).toContain(section.label)
      for (const [name, section] of Object.entries(page.sections)) {
        for (const field of Object.keys(section.fields)) {
          expect(wrapper.find(`[data-path="${name}.${field}"]`).exists()).toBe(true)
        }
      }
      wrapper.unmount()
    },
  )

  it('mengisi form dari draf dan menyimpan hanya isian yang berbeda dari bawaan', async () => {
    route((path, method, body) => {
      if (method === 'PUT') {
        return json(200, { data: record('home', { draft: body.content, has_draft: true }) })
      }
      return json(200, { data: record('home', { draft: { hero: { title_lead: 'Halo' } } }) })
    })
    const { wrapper } = await mountView(PageEditorView, '/admin/pages/home', { pageKey: 'home' })

    const lead = wrapper.find('[data-path="hero.title_lead"] input')
    expect(lead.element.value).toBe('Halo')
    const save = wrapper.find('button[type="submit"]')
    expect(save.attributes('disabled')).toBeDefined()

    await wrapper.find('[data-path="hero.lede"] textarea').setValue('Pembuka baru')
    expect(wrapper.text()).toContain('Ada perubahan yang belum disimpan.')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    const put = calls.find((call) => call.method === 'PUT')
    expect(put.path).toBe('/admin/pages/home')
    expect(put.body).toEqual({ content: { hero: { title_lead: 'Halo', lede: 'Pembuka baru' } } })
    expect(useToast().toasts.value[0].text).toContain('Draf disimpan')
    expect(wrapper.text()).toContain('Ada draf belum terbit')
  })

  it('galat 422 tampil di bawah isian yang bersangkutan', async () => {
    route((path, method) => {
      if (method === 'PUT') {
        return json(422, {
          message: 'Data tidak valid.',
          errors: { 'hero.title_lead': ['Judul awal maksimal 24 karakter.'] },
        })
      }
      return json(200, { data: record('home') })
    })
    const { wrapper } = await mountView(PageEditorView, '/admin/pages/home', { pageKey: 'home' })

    await wrapper.find('[data-path="hero.title_lead"] input').setValue('x'.repeat(30))
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.find('[data-path="hero.title_lead"]').text()).toContain(
      'Judul awal maksimal 24 karakter.',
    )
    expect(wrapper.text()).toContain('1 isian perlu diperbaiki.')
    expect(useToast().toasts.value[0].bad).toBe(true)
  })

  it('Terbitkan menyimpan perubahan dulu lalu menerbitkan setelah konfirmasi', async () => {
    let item = record('home')
    route((path, method, body) => {
      if (method === 'PUT') item = record('home', { draft: body.content, has_draft: true })
      if (method === 'POST') {
        item = record('home', { published: item.draft, published_at: '2026-12-09T07:00:00Z' })
      }
      return json(200, { data: item })
    })
    const { wrapper } = await mountView(PageEditorView, '/admin/pages/home', { pageKey: 'home' })

    const publish = () => wrapper.findAll('button').find((b) => b.text() === 'Terbitkan')
    expect(publish().attributes('disabled')).toBeDefined()
    await wrapper.find('[data-path="hero.lede"] textarea').setValue('Terbit baru')
    await publish().trigger('click')
    expect(calls.some((call) => call.method === 'POST')).toBe(false)
    await document.querySelector('.confirm-publish').click()
    await flushPromises()

    expect(calls.filter((c) => c.method !== 'GET').map((c) => `${c.method} ${c.path}`)).toEqual([
      'PUT /admin/pages/home',
      'POST /admin/pages/home/publish',
    ])
    expect(useToast().toasts.value.at(-1).text).toContain('Beranda diterbitkan')
    expect(wrapper.find('.ahead').text()).toContain('Terbit')
  })

  it('Buang draf menghapus draf dan mengembalikan isian ke versi terbit', async () => {
    route((path, method) => {
      if (method === 'DELETE') return new Response(null, { status: 204 })
      return json(200, {
        data: record('home', {
          draft: { hero: { lede: 'Draf' } },
          published: { hero: { lede: 'Terbit' } },
          has_draft: true,
        }),
      })
    })
    const { wrapper } = await mountView(PageEditorView, '/admin/pages/home', { pageKey: 'home' })
    const lede = wrapper.find('[data-path="hero.lede"] textarea')
    expect(lede.element.value).toBe('Draf')

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Buang draf')
      .trigger('click')
    await document.querySelector('.confirm-discard').click()
    await flushPromises()

    expect(calls.at(-1)).toMatchObject({ method: 'DELETE', path: '/admin/pages/home/draft' })
    expect(lede.element.value).toBe('Terbit')
    expect(wrapper.findAll('button').some((b) => b.text() === 'Buang draf')).toBe(false)
  })

  it('pencarian isian memfokuskan isian yang dipilih', async () => {
    route(() => json(200, { data: record('home') }))
    const { wrapper } = await mountView(PageEditorView, '/admin/pages/home', { pageKey: 'home' })
    Element.prototype.scrollIntoView = vi.fn()

    await wrapper.find('input[type="search"]').setValue('kalimat pembuka')
    await wrapper.find('input[type="search"]').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.find('[data-path="hero.lede"] textarea').element)
  })
})

describe('PageListView', () => {
  it('menampilkan semua halaman dengan status Bawaan, Terbit, atau Ada draf', async () => {
    route(() =>
      json(200, {
        data: [
          record('home', {
            has_draft: true,
            updated_at: '2026-12-09T03:00:00Z',
            updated_by: 'Fathin',
          }),
          record('about', { published_at: '2026-12-08T03:00:00Z' }),
        ],
      }),
    )
    const { wrapper } = await mountView(PageListView, '/admin/pages')
    const cards = wrapper.findAll('.card')
    expect(cards).toHaveLength(PAGES.length)

    const byLabel = Object.fromEntries(cards.map((card) => [card.find('h2').text(), card]))
    expect(byLabel['Beranda'].text()).toContain('Ada draf belum terbit')
    expect(byLabel['Beranda'].text()).toContain('Fathin')
    expect(byLabel['Tentang'].text()).toContain('Terbit')
    expect(byLabel['Kontak'].text()).toContain('Bawaan')
    expect(byLabel['Beranda'].attributes('href')).toBe('/admin/pages/home')
  })
})
