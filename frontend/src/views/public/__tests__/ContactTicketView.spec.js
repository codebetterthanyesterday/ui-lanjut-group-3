import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { routes } from '@/router/routes'
import { resetPageContent } from '@/composables/usePageContent'
import { resetMessagesState } from '@/composables/useMessages'
import ContactTicketView from '../ContactTicketView.vue'

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

beforeEach(() => {
  localStorage.clear()
  resetPageContent()
  resetMessagesState()
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => vi.unstubAllGlobals())

describe('ContactTicketView', () => {
  it('menampilkan nomor referensi tiket, tujuan, dan tautan ke Pesan saya', async () => {
    fetch.mockImplementation((url) => {
      if (String(url).includes('/messages/MSG-26-0001')) {
        return Promise.resolve(
          json(200, {
            data: {
              id: 1,
              reference: 'MSG-26-0001',
              need: 'Website',
              to_member: { name: 'Rizki' },
              created_at: '2026-12-09T10:00:00+07:00',
            },
          }),
        )
      }
      return Promise.resolve(json(200, { data: { key: 'global', content: {} } }))
    })

    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push('/contact/tiket/MSG-26-0001')
    await router.isReady()

    const wrapper = mount(ContactTicketView, {
      props: { refCode: 'MSG-26-0001' },
      global: { plugins: [router] },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('Terkirim!')
    expect(wrapper.text()).toContain('MSG-26-0001')
    expect(wrapper.text()).toContain('Rizki')
    expect(wrapper.text()).toContain('Website')
    expect(wrapper.find('a[href="/messages"]').exists()).toBe(true)
  })
})
