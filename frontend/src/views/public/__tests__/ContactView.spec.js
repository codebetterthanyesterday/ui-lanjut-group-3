import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { routes } from '@/router/routes'
import { resetPageContent } from '@/composables/usePageContent'
import { resetMessagesState } from '@/composables/useMessages'
import ContactView from '../ContactView.vue'

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const MEMBERS = [
  { id: 6, slug: 'rizki', name: 'Rizki', role: 'QA & DevOps', tone: 'sage', available: true },
  { id: 4, slug: 'deopatria', name: 'Deopatria', role: 'Frontend', tone: 'lime', available: false },
]

function serve({ postStatus = 201, postBody } = {}) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url, init) => {
      const target = String(url)
      if (target.endsWith('/members')) {
        return Promise.resolve(json(200, { data: MEMBERS }))
      }
      if (target.includes('/pages/')) {
        return Promise.resolve(json(200, { data: { key: 'contact', content: {} } }))
      }
      if (target.endsWith('/messages') && init?.method === 'POST') {
        return Promise.resolve(
          json(
            postStatus,
            postBody ?? {
              data: {
                id: 1,
                reference: 'MSG-26-0001',
                to_member_id: 6,
                to_member: MEMBERS[0],
                name: 'Laras Wijaya',
                need: 'Website',
                status: 'sent',
                created_at: '2026-12-09T10:00:00+07:00',
              },
            },
          ),
        )
      }
      return Promise.resolve(json(404, { message: 'Tidak ditemukan' }))
    }),
  )
}

async function mountAt(path, props = {}) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(ContactView, { props, global: { plugins: [router] } })
  await flushPromises()
  return { wrapper, router }
}

beforeEach(() => {
  localStorage.clear()
  resetPageContent()
  resetMessagesState()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ContactView', () => {
  it('memilih anggota otomatis dari parameter :slug dan beralih ke tim bila penuh', async () => {
    serve()
    const { wrapper } = await mountAt('/contact/rizki', { slug: 'rizki' })
    expect(wrapper.find('#c-to').element.value).toBe('rizki')

    const unavailable = await mountAt('/contact/deopatria', { slug: 'deopatria' })
    expect(unavailable.wrapper.find('#c-to').element.value).toBe('tim')
    expect(unavailable.wrapper.text()).toContain('sedang penuh')
  })

  it('menampilkan error validasi per kolom saat form dikirim kosong', async () => {
    serve()
    const { wrapper } = await mountAt('/contact')

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Nama wajib diisi')
    expect(wrapper.text()).toContain('Email wajib diisi')
    expect(wrapper.text()).toContain('Nomor HP wajib diisi')
    expect(wrapper.text()).toContain('Pilih salah satu')
    expect(wrapper.text()).toContain('Ceritakan sedikit kebutuhanmu')
  })

  it('mengirim form valid lalu mengarahkan ke halaman tiket sukses dengan router.push', async () => {
    serve()
    const { wrapper, router } = await mountAt('/contact/rizki', { slug: 'rizki' })

    await wrapper.find('#c-name').setValue('Laras Wijaya')
    await wrapper.find('#c-email').setValue('laras@kopinusa.id')
    await wrapper.find('#c-phone').setValue('081234567890')
    await wrapper.find('.chips button').trigger('click')
    await wrapper.find('#c-body').setValue('Halo, kami ingin berdiskusi pembuatan web katalog.')

    const pushSpy = vi.spyOn(router, 'push')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    await vi.waitFor(() => {
      expect(pushSpy).toHaveBeenCalledWith({
        name: 'contact-ticket',
        params: { refCode: 'MSG-26-0001' },
      })
      expect(router.currentRoute.value.name).toBe('contact-ticket')
    })
    expect(router.currentRoute.value.params.refCode).toBe('MSG-26-0001')
  })

  it('menampilkan banner galat server dan mempertahankan isian bila API gagal 500', async () => {
    serve({ postStatus: 500, postBody: { message: 'Server error' } })
    const { wrapper } = await mountAt('/contact')

    await wrapper.find('#c-name').setValue('Laras Wijaya')
    await wrapper.find('#c-email').setValue('laras@kopinusa.id')
    await wrapper.find('#c-phone').setValue('081234567890')
    await wrapper.find('.chips button').trigger('click')
    await wrapper.find('#c-body').setValue('Halo, kami ingin berdiskusi pembuatan web katalog.')

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.find('.banner-err').exists()).toBe(true)
    expect(wrapper.find('#c-name').element.value).toBe('Laras Wijaya')
  })

  it('klik kirim berkali-kali hanya mengirim satu pesan dan isian terkunci selama proses', async () => {
    serve()
    const { wrapper } = await mountAt('/contact')
    await wrapper.find('#c-name').setValue('Laras Wijaya')
    await wrapper.find('#c-email').setValue('laras@kopinusa.id')
    await wrapper.find('#c-phone').setValue('081234567890')
    await wrapper.find('.chips button').trigger('click')
    await wrapper.find('#c-body').setValue('Halo, kami ingin berdiskusi pembuatan web katalog.')

    wrapper.find('form').trigger('submit')
    await wrapper.find('form').trigger('submit')
    expect(wrapper.find('.form-lock').element.disabled).toBe(true)
    expect(wrapper.find('.sendbtn').attributes('aria-busy')).toBe('true')
    await flushPromises()

    const posts = fetch.mock.calls.filter(([, init]) => init?.method === 'POST')
    expect(posts).toHaveLength(1)
  })
})
