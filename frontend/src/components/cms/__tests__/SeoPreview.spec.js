// Pratinjau SEO dan kartu berbagi di editor CMS (E9-16, E10-04).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { routes } from '@/router/routes'
import { getDefaults } from '@/content'
import { clone } from '@/content/diff'
import SeoPreview from '../SeoPreview.vue'

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify({ data: { content: {} } }))),
  )
})
afterEach(() => vi.unstubAllGlobals())

async function mountPreview(pageKey, content) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  // Buka halaman dulu supaya router tidak memuat beranda di latar setelah test berakhir.
  await router.push('/team')
  const wrapper = mount(SeoPreview, {
    props: { pageKey, route: pageKey === 'project-detail' ? 'project-detail' : 'team', content },
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper
}

const team = (image) => {
  const content = clone(getDefaults('team'))
  content.seo = { title: 'Kenalan dengan tim', description: 'Enam orang, satu studio.', image }
  return content
}

describe('SeoPreview: kartu berbagi', () => {
  it('memakai gambar berbagi halaman, rasio 1.91:1, dengan judul dan deskripsi', async () => {
    const wrapper = await mountPreview('team', team({ url: '/storage/og-tim.jpg', alt: 'Tim' }))
    const card = wrapper.find('.share')
    expect(card.find('.media-image').attributes('style')).toContain('aspect-ratio: 1.91 / 1')
    expect(card.find('img:not(.fallback)').attributes()).toMatchObject({
      src: '/storage/og-tim.jpg',
      alt: 'Tim',
    })
    expect(card.find('.share-title').text()).toBe('Kenalan dengan tim')
    expect(card.find('.share-desc').text()).toBe('Enam orang, satu studio.')
    expect(wrapper.text()).toContain('Gambar berbagi halaman ini.')
  })

  it('tanpa gambar: gambar merek bawaan (og-default) dan penjelasannya', async () => {
    const wrapper = await mountPreview('team', team({ url: '', alt: '' }))
    expect(wrapper.find('.share img:not(.fallback)').attributes('src')).toBe('/og-default.png')
    expect(wrapper.text()).toContain('memakai gambar merek bawaan')
  })

  it('gambar gagal dimuat: placeholder og-default', async () => {
    const wrapper = await mountPreview('team', team({ url: '/hilang.jpg', alt: '' }))
    await wrapper.find('.share img:not(.fallback)').trigger('error')
    expect(wrapper.find('.share .fallback').attributes('src')).toBe('/og-default.png')
  })

  it('detail proyek menjelaskan bahwa sampul dipakai bila gambar kosong', async () => {
    const content = clone(getDefaults('project-detail'))
    const wrapper = await mountPreview('project-detail', content)
    expect(wrapper.text()).toContain('memakai sampulnya sendiri')
  })
})
