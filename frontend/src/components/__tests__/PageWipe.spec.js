import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import PageWipe from '../PageWipe.vue'
import { forgetPageHints, rememberMembers } from '@/router/transition'

const Blank = { template: '<div />' }

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/',
        name: 'home',
        component: Blank,
        meta: { depth: 0, tab: 0, wipe: { tone: 'lime' } },
      },
      {
        path: '/team',
        name: 'team',
        component: Blank,
        meta: { title: 'Tim', depth: 1, tab: 1, wipe: { tone: 'blue' } },
      },
      {
        path: '/team/:slug',
        name: 'member-detail',
        component: Blank,
        meta: { title: 'Profil Anggota', depth: 2, wipe: { tone: 'lime' } },
      },
      { path: '/admin', name: 'admin-dashboard', component: Blank, meta: { depth: 3 } },
    ],
  })
}

let router
let wrapper

beforeEach(async () => {
  vi.useFakeTimers()
  forgetPageHints()
  router = makeRouter()
  router.push('/')
  await router.isReady()
  wrapper = mount(PageWipe, { global: { plugins: [router] } })
})

afterEach(() => {
  wrapper.unmount()
  vi.useRealTimers()
})

describe('PageWipe', () => {
  it('tidak tampil saat halaman pertama dimuat', () => {
    expect(wrapper.find('.wipe').exists()).toBe(false)
  })

  it('menampilkan judul dan warna halaman tujuan, lalu hilang sendiri', async () => {
    await router.push('/team')
    const wipe = wrapper.get('.wipe')
    expect(wipe.text()).toBe('Tim')
    expect(wipe.attributes('style')).toContain('var(--color-accent-blue)')
    expect(wipe.classes()).toContain('fwd')
    expect(wipe.attributes('aria-hidden')).toBe('true')

    vi.advanceTimersByTime(800)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.wipe').exists()).toBe(false)
  })

  it('profil anggota memakai nama depan dan warna pita, kembali ke Tim bergerak turun', async () => {
    rememberMembers([{ slug: 'fathin', name: 'Fathin Abrar', tone: 'sage' }])
    await router.push('/team/fathin')
    expect(wrapper.get('.wipe').text()).toBe('Fathin')
    expect(wrapper.get('.wipe').attributes('style')).toContain('var(--color-accent-sage)')

    await router.push('/team')
    expect(wrapper.get('.wipe').classes()).toContain('back')
  })

  it('tidak tampil saat masuk dashboard admin', async () => {
    await router.push('/admin')
    expect(wrapper.find('.wipe').exists()).toBe(false)
  })
})
