import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { routes } from '@/router/routes'
import ProjectCard from '../ProjectCard.vue'

async function mountCard(props) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push('/projects')
  await router.isReady()
  return mount(ProjectCard, {
    props,
    global: { plugins: [router] },
  })
}

const SAMPLE_PROJECT = {
  slug: 'gatra-tiket',
  title: 'Gatra Tiket',
  summary: 'Platform tiket acara komunitas.',
  category: 'Web App',
  year: 2026,
  tone: 'blue',
  featured: true,
  stack: ['Vue 3', 'Laravel', 'MySQL', 'Vitest', 'Docker'],
  members: [
    { slug: 'fathin', name: 'Fathin Abrar', tone: 'lime' },
    { slug: 'adam', name: 'Adam Priyatna', tone: 'blue' },
    { slug: 'yudi', name: 'Yudi Pratama', tone: 'sage' },
    { slug: 'rizki', name: 'Rizki', tone: 'blue' },
  ],
}

describe('ProjectCard', () => {
  it('menampilkan detail kartu, badge Pilihan, maksimal 3 avatar dan 4 stack', async () => {
    const wrapper = await mountCard({ project: SAMPLE_PROJECT })

    expect(wrapper.find('a.work').attributes('href')).toBe('/projects/gatra-tiket')
    expect(wrapper.find('h3').text()).toBe('Gatra Tiket')
    expect(wrapper.find('p').text()).toBe('Platform tiket acara komunitas.')
    expect(wrapper.find('.wm').text()).toContain('Web App · 2026')
    expect(wrapper.find('.chip-featured').text()).toContain('Pilihan')
    expect(wrapper.findAll('.avs .av')).toHaveLength(3)
    expect(wrapper.findAll('.stack .chip')).toHaveLength(4)
  })

  it('menyembunyikan badge Pilihan bila bukan unggulan', async () => {
    const wrapper = await mountCard({
      project: { ...SAMPLE_PROJECT, featured: false, members: [], stack: [] },
    })

    expect(wrapper.find('.chip-featured').exists()).toBe(false)
    expect(wrapper.find('.avs').exists()).toBe(false)
    expect(wrapper.find('.stack').exists()).toBe(false)
  })

  it('mode preview merender article tanpa RouterLink', async () => {
    const wrapper = await mountCard({ project: SAMPLE_PROJECT, preview: true })

    expect(wrapper.element.tagName).toBe('ARTICLE')
    expect(wrapper.find('a.work').exists()).toBe(false)
  })
})
