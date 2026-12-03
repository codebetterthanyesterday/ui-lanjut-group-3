import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { routes } from '@/router/routes'
import AboutView from '../AboutView.vue'
import { ABOUT } from '@/config/about'

async function mountAbout() {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push('/about')
  await router.isReady()
  return mount(AboutView, { global: { plugins: [router] } })
}

describe('AboutView', () => {
  it('breadcrumb Beranda > Tentang dari meta rute', async () => {
    const wrapper = await mountAbout()
    const crumbs = wrapper.find('.crumbs')

    expect(crumbs.find('a').attributes('href')).toBe('/')
    expect(crumbs.find('[aria-current="page"]').text()).toBe('Tentang')
  })

  it('judul halaman dan manifesto tampil', async () => {
    const wrapper = await mountAbout()
    expect(wrapper.find('h1.ptitle').text()).toBe('Tentangkami.')
    expect(wrapper.find('.manifesto').text()).toContain('pertanyaan')
  })

  it('nilai, tahap kerja, dan perjalanan dirender dari config', async () => {
    const wrapper = await mountAbout()

    expect(wrapper.findAll('.val h3').map((h) => h.text())).toEqual(
      ABOUT.values.map((v) => v.title),
    )
    expect(wrapper.findAll('.step')).toHaveLength(4)
    expect(wrapper.findAll('.step')[3].classes()).toContain('dark')
    expect(wrapper.findAll('.yr-i b').map((b) => b.text())).toEqual(ABOUT.timeline.map((t) => t[0]))
  })
})
