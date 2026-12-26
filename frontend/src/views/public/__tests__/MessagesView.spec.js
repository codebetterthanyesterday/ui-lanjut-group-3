import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { routes } from '@/router/routes'
import { resetPageContent } from '@/composables/usePageContent'
import { MESSAGES_STORAGE_KEY, resetMessagesState, useMessages } from '@/composables/useMessages'
import MessagesView from '../MessagesView.vue'

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

beforeEach(() => {
  localStorage.clear()
  resetPageContent()
  resetMessagesState()
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => vi.unstubAllGlobals())

describe('MessagesView (publik)', () => {
  it('menampilkan keadaan kosong bila belum ada tiket tersimpan', async () => {
    fetch.mockResolvedValue(json(200, { data: { key: 'global', content: {} } }))

    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push('/messages')
    await router.isReady()

    const wrapper = mount(MessagesView, { global: { plugins: [router] } })
    await flushPromises()

    expect(wrapper.text()).toContain('Belum ada tiket')
  })

  it('menampilkan daftar tiket beserta progres status dan balasan dari tim', async () => {
    localStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify(['MSG-26-0412']))
    useMessages().myRefs.value = ['MSG-26-0412']

    fetch.mockImplementation((url) => {
      if (String(url).includes('/messages/MSG-26-0412')) {
        return Promise.resolve(
          json(200, {
            data: {
              id: 2,
              reference: 'MSG-26-0412',
              to_member: { name: 'Rizki' },
              need: 'UI/UX',
              status: 'replied',
              body: 'Ingin konsultasi UI/UX aplikasi.',
              reply: 'Halo, siap kita diskusikan besok!',
              created_at: '2026-12-09T10:00:00+07:00',
            },
          }),
        )
      }
      return Promise.resolve(json(200, { data: { key: 'global', content: {} } }))
    })

    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push('/messages')
    await router.isReady()

    const wrapper = mount(MessagesView, { global: { plugins: [router] } })
    await flushPromises()

    expect(wrapper.text()).toContain('MSG-26-0412')
    expect(wrapper.text()).toContain('DIBALAS')
    expect(wrapper.text()).toContain('Halo, siap kita diskusikan besok!')
  })

  it('Lacak tanpa nomor referensi menjelaskan apa yang kurang', async () => {
    fetch.mockResolvedValue(json(200, { data: { key: 'global', content: {} } }))
    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push('/messages')
    const wrapper = mount(MessagesView, { global: { plugins: [router] } })
    await flushPromises()

    await wrapper.find('.lookup').trigger('submit')
    expect(wrapper.find('#lookup-error').text()).toContain('nomor referensinya')
    expect(wrapper.find('#lookup-ref').attributes('aria-invalid')).toBe('true')
    await wrapper.find('#lookup-ref').setValue('M')
    expect(wrapper.find('#lookup-error').exists()).toBe(false)
  })
})
