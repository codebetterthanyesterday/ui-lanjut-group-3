import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { routes } from '@/router/routes'
import { setAuthToken } from '@/composables/useApi'
import { useAuth } from '@/composables/useAuth'
import { resetMessagesState, useMessages } from '@/composables/useMessages'
import DashboardView from '../DashboardView.vue'

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const DASHBOARD_DATA = {
  data: {
    members: {
      total: 6,
      available: 5,
      busy: 1,
      items: [
        { id: 1, slug: 'fathin', name: 'Fathin', role: 'Fullstack', tone: 'lime', available: true },
        { id: 6, slug: 'rizki', name: 'Rizki', role: 'QA', tone: 'sage', available: true },
      ],
    },
    projects: {
      total: 7,
      published: 6,
      draft: 1,
      archived: 0,
      featured: 3,
      by_category: [
        { name: 'Web App', slug: 'web-app', count: 4 },
        { name: 'Mobile', slug: 'mobile', count: 3 },
      ],
    },
    messages: {
      total: 4,
      unread: 2,
      read: 1,
      replied: 1,
      recent: [
        {
          id: 1,
          reference: 'MSG-26-0001',
          name: 'Laras Wijaya',
          body: 'Butuh website kedai kopi.',
          status: 'sent',
          created_at: '2026-12-09T09:00:00+07:00',
        },
      ],
    },
    attention: {
      unread_messages: 2,
      unreplied_messages: 3,
      draft_projects: 1,
      busy_members: 1,
    },
    activity: [
      {
        id: 'message-1',
        type: 'message',
        title: 'Pesan dari Laras Wijaya',
        subtitle: 'Website · MSG-26-0001',
        status: 'sent',
        at: '2026-12-09T09:00:00+07:00',
      },
    ],
  },
}

beforeEach(() => {
  resetMessagesState()
  setAuthToken('token-admin')
  useAuth().user.value = { id: 1, name: 'Rizki Admin', email: 'admin@portofolio.test' }
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => {
  setAuthToken(null)
  vi.unstubAllGlobals()
})

describe('Admin DashboardView', () => {
  it('memuat ikhtisar dashboard: kartu metrik, komposisi, Perlu perhatian, pesan terbaru, aktivitas, dan ketersediaan', async () => {
    fetch.mockResolvedValue(json(200, DASHBOARD_DATA))

    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push('/admin')
    await router.isReady()

    const wrapper = mount(DashboardView, { global: { plugins: [router] } })
    await flushPromises()

    expect(wrapper.find('h1').text()).toBe('Ikhtisar')
    expect(wrapper.text()).toContain('Halo, Rizki')
    expect(wrapper.findAll('.nums .num')).toHaveLength(4)
    expect(wrapper.text()).toContain('Komposisi proyek')
    expect(wrapper.text()).toContain('Perlu perhatian')
    expect(wrapper.text()).toContain('2 pesan baru belum dibaca')
    expect(wrapper.text()).toContain('1 proyek masih berstatus draf')
    expect(wrapper.text()).toContain('Pesan dari Laras Wijaya')
    expect(wrapper.text()).toContain('Ketersediaan anggota')
    expect(useMessages().unreadCount.value).toBe(2)
  })

  it('menampilkan tombol Coba lagi saat API dashboard gagal', async () => {
    fetch.mockResolvedValueOnce(json(500, { message: 'Server error' }))

    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push('/admin')
    await router.isReady()

    const wrapper = mount(DashboardView, { global: { plugins: [router] } })
    await flushPromises()

    expect(wrapper.text()).toContain('Gagal memuat ikhtisar')
    expect(wrapper.text()).toContain('Coba lagi')
  })
})
