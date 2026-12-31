import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { routes } from '@/router/routes'
import { resetPageContent } from '@/composables/usePageContent'
import AboutView from '../AboutView.vue'
import HomeView from '../HomeView.vue'

// E9-14: halaman publik merender seksi sesuai urutan dan visibilitas dari CMS.

const json = (body) =>
  new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } })

function serve(pages) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url) => {
      const key = String(url).match(/\/pages\/([\w-]+)$/)?.[1]
      if (key) return Promise.resolve(json({ data: { key, content: pages[key] ?? {} } }))
      return Promise.resolve(json({ data: [], meta: { total: 0 } }))
    }),
  )
}

async function mountAt(component, path) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push(path)
  await router.isReady()
  const wrapper = mount(component, { global: { plugins: [router] } })
  await flushPromises()
  return wrapper
}

beforeEach(() => resetPageContent())
afterEach(() => vi.unstubAllGlobals())

describe('urutan & visibilitas seksi', () => {
  it('Beranda: urutan bawaan sama seperti sebelumnya', async () => {
    serve({})
    const wrapper = await mountAt(HomeView, '/')
    const html = wrapper.html()
    const order = ['bands-wrap', 'Teknologi', 'Lihat semua', 'cta-wrap'].map((m) => html.indexOf(m))
    expect(wrapper.find('.bands-wrap').exists()).toBe(true)
    expect(wrapper.find('.cta-wrap').exists()).toBe(true)
    expect(order[0]).toBeLessThan(order[3])
  })

  it('Beranda: ajakan kontak dipindah ke atas, pita anggota disembunyikan', async () => {
    serve({
      home: {
        layout: {
          order: ['contact_cta', 'members', 'stack', 'featured', 'services'],
          hidden: ['members'],
        },
      },
    })
    const wrapper = await mountAt(HomeView, '/')
    expect(wrapper.find('.bands-wrap').exists()).toBe(false)
    const html = wrapper.html()
    expect(html.indexOf('cta-wrap')).toBeLessThan(html.indexOf('class="wrap sec"'))
    // Hero tetap paling atas.
    expect(html.indexOf('<h1')).toBeLessThan(html.indexOf('cta-wrap'))
  })

  it('Tentang: perjalanan sebelum nilai, foto tim disembunyikan, isinya tetap ada di konten', async () => {
    serve({
      about: {
        timeline: { items: [{ year: '2026', title: 'Portofolio', text: '' }] },
        layout: { order: ['timeline', 'values', 'steps'], hidden: ['team_photo'] },
      },
    })
    const wrapper = await mountAt(AboutView, '/about')
    const headings = wrapper.findAll('h2').map((h) => h.text())
    const timeline = headings.findIndex((h) => /Perjalanan|perjalanan/.test(h))
    const values = headings.findIndex((h) => h === wrapper.find('#about-values').text())
    expect(timeline).toBeGreaterThan(-1)
    expect(timeline).toBeLessThan(values)
    expect(wrapper.find('figure').exists()).toBe(false)
  })
})
