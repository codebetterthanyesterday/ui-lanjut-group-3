import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { routes } from '@/router/routes'
import { setAuthToken } from '@/composables/useApi'
import { resetPageContent } from '@/composables/usePageContent'
import { resetMessagesState, useMessages } from '@/composables/useMessages'
import { useToast } from '@/composables/useToast'
import MessagesView from '../MessagesView.vue'

const json = (status, body) =>
  new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: status === 204 ? {} : { 'Content-Type': 'application/json' },
  })

const INITIAL_MESSAGES = [
  {
    id: 1,
    reference: 'MSG-26-0001',
    to_member_id: null,
    to_member: null,
    name: 'Laras Wijaya',
    email: 'laras@kopinusa.id',
    phone: '081234567890',
    need: 'Website',
    body: 'Kami butuh website katalog untuk kedai kopi.',
    status: 'sent',
    reply: null,
    created_at: '2026-12-09T09:00:00+07:00',
  },
  {
    id: 2,
    reference: 'MSG-26-0002',
    to_member_id: 6,
    to_member: { id: 6, slug: 'rizki', name: 'Rizki' },
    name: 'Andre Halim',
    email: 'andre@edukasi.co',
    phone: '082198765432',
    need: 'UI/UX',
    body: 'Ingin audit UX aplikasi belajar kami.',
    status: 'replied',
    reply: 'Siap, kami jadwalkan minggu depan.',
    created_at: '2026-12-08T14:00:00+07:00',
    replied_at: '2026-12-08T16:00:00+07:00',
  },
]

beforeEach(() => {
  resetPageContent()
  resetMessagesState()
  setAuthToken('token-admin')
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => {
  setAuthToken(null)
  vi.unstubAllGlobals()
})

async function mountInbox() {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push('/admin/messages')
  await router.isReady()
  const wrapper = mount(MessagesView, { global: { plugins: [router] } })
  await flushPromises()
  return wrapper
}

describe('Admin MessagesView', () => {
  it('memuat daftar pesan, memfilter status, auto Dibaca saat dibuka, dan balas di tempat', async () => {
    fetch.mockImplementation((url, init) => {
      const target = String(url)
      if (target.includes('/pages/')) {
        return Promise.resolve(json(200, { data: { key: 'global', content: {} } }))
      }
      if (target.endsWith('/admin/messages')) {
        return Promise.resolve(
          json(200, {
            data: INITIAL_MESSAGES,
            counts: { all: 2, sent: 1, read: 0, replied: 1 },
          }),
        )
      }
      if (target.endsWith('/admin/messages/1/status') && init?.method === 'PATCH') {
        return Promise.resolve(json(200, { data: { ...INITIAL_MESSAGES[0], status: 'read' } }))
      }
      if (target.endsWith('/admin/messages/1/reply') && init?.method === 'POST') {
        return Promise.resolve(
          json(200, {
            data: {
              ...INITIAL_MESSAGES[0],
              status: 'replied',
              reply: 'Terima kasih, kami hubungi segera.',
              replied_at: '2026-12-09T11:00:00+07:00',
            },
          }),
        )
      }
      return Promise.resolve(json(404, {}))
    })

    const wrapper = await mountInbox()
    expect(wrapper.text()).toContain('Laras Wijaya')
    expect(wrapper.text()).toContain('Andre Halim')
    expect(useMessages().unreadCount.value).toBe(1)

    // Filter ke Baru -> hanya Laras
    await wrapper.findAll('[role="tab"]')[1].trigger('click')
    expect(wrapper.findAll('.msg-row')).toHaveLength(1)

    // Klik pesan baru -> otomatis memanggil PATCH status -> read dan unreadCount jadi 0
    await wrapper.find('.msg-row').trigger('click')
    await flushPromises()

    expect(useMessages().unreadCount.value).toBe(0)
    expect(wrapper.find('.msg-pane').text()).toContain('MSG-26-0001')

    // Pilih Semua agar bisa melihat hasil balasan pada pesan #1
    await wrapper.findAll('[role="tab"]')[0].trigger('click')
    await wrapper.find('#reply-body').setValue('Terima kasih, kami hubungi segera.')
    await wrapper.find('.reply-form').trigger('submit')
    await flushPromises()

    expect(wrapper.find('.msg-pane').text()).toContain('Terima kasih, kami hubungi segera.')
  })

  it('menampilkan keadaan gagal dengan tombol Coba lagi', async () => {
    fetch.mockImplementation((url) => {
      if (String(url).includes('/pages/')) {
        return Promise.resolve(json(200, { data: { key: 'global', content: {} } }))
      }
      return Promise.resolve(json(500, { message: 'Gagal server' }))
    })

    const wrapper = await mountInbox()
    expect(wrapper.text()).toContain('Gagal memuat kotak pesan')
    expect(wrapper.text()).toContain('Coba lagi')
  })

  it('balasan yang sedang dikirim tidak mengunci atau menghapus isian pesan lain', async () => {
    let answer
    const open = { ...INITIAL_MESSAGES[1], status: 'read', reply: null }
    fetch.mockImplementation((url, init) => {
      const target = String(url)
      if (target.endsWith('/reply')) return new Promise((resolve) => (answer = resolve))
      if (init?.method === 'PATCH')
        return Promise.resolve(json(200, { data: { ...INITIAL_MESSAGES[0], status: 'read' } }))
      if (target.endsWith('/admin/messages'))
        return Promise.resolve(json(200, { data: [INITIAL_MESSAGES[0], open] }))
      return Promise.resolve(json(200, { data: { key: 'global', content: {} } }))
    })
    const wrapper = await mountInbox()
    const send = () => wrapper.find('.reply-form button[type="submit"]')
    await wrapper.findAll('.msg-row')[0].trigger('click')
    await flushPromises()
    await wrapper.find('#reply-body').setValue('Balasan untuk Laras')
    await wrapper.find('.reply-form').trigger('submit')
    await flushPromises()
    expect(send().attributes('aria-busy')).toBe('true')

    await wrapper.findAll('.msg-row')[1].trigger('click')
    expect(send().attributes('aria-busy')).toBeUndefined()
    await wrapper.find('#reply-body').setValue('Balasan untuk Andre')

    answer(json(200, { data: { ...INITIAL_MESSAGES[0], status: 'replied', reply: 'x' } }))
    await flushPromises()
    expect(wrapper.find('#reply-body').element.value).toBe('Balasan untuk Andre')
  })

  it('409: menampilkan alasan server lalu memuat ulang daftar', async () => {
    const reason = 'Pesan ini sudah dibalas. Muat ulang untuk melihat balasannya.'
    fetch.mockImplementation((url, init) => {
      const target = String(url)
      if (target.endsWith('/reply')) return Promise.resolve(json(409, { message: reason }))
      if (init?.method === 'PATCH')
        return Promise.resolve(json(200, { data: { ...INITIAL_MESSAGES[0], status: 'read' } }))
      if (target.endsWith('/admin/messages'))
        return Promise.resolve(json(200, { data: INITIAL_MESSAGES }))
      return Promise.resolve(json(200, { data: { key: 'global', content: {} } }))
    })
    useToast().toasts.value = []
    const wrapper = await mountInbox()
    await wrapper.findAll('.msg-row')[0].trigger('click')
    await flushPromises()
    await wrapper.find('#reply-body').setValue('Balasan untuk Laras')
    await wrapper.find('.reply-form').trigger('submit')
    await flushPromises()

    expect(useToast().toasts.value[0]).toMatchObject({ text: reason, bad: true })
    const loads = fetch.mock.calls.filter(([url]) => String(url).endsWith('/admin/messages'))
    expect(loads).toHaveLength(2)
  })
})
