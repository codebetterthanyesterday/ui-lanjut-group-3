import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import AccountView from '../AccountView.vue'
import { setAuthToken } from '@/composables/useApi'
import { useAuth } from '@/composables/useAuth'

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

let fetchMock

async function fill(wrapper, current, next, confirm) {
  await wrapper.find('#current-password').setValue(current)
  await wrapper.find('#new-password').setValue(next)
  await wrapper.find('#confirm-password').setValue(confirm)
  await wrapper.find('form').trigger('submit')
  await flushPromises()
}

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  setAuthToken('1|abc')
  useAuth().user.value = { id: 1, name: 'Fathin', email: 'admin@portofolio.test' }
})

afterEach(() => {
  vi.unstubAllGlobals()
  useAuth().clearSession()
})

describe('AccountView', () => {
  it('menampilkan nama dan email admin', () => {
    const wrapper = mount(AccountView)
    expect(wrapper.find('.profile').text()).toContain('Fathin')
    expect(wrapper.find('.profile').text()).toContain('admin@portofolio.test')
  })

  it('validasi lokal: kolom kosong, sandi pendek, konfirmasi beda', async () => {
    const wrapper = mount(AccountView)

    await fill(wrapper, '', 'pendek', 'lain')

    expect(wrapper.find('#current-password-error').text()).toBe('Kata sandi lama wajib diisi.')
    expect(wrapper.find('#new-password-error').text()).toBe('Kata sandi baru minimal 8 karakter.')
    expect(wrapper.find('#confirm-password-error').text()).toBe('Konfirmasi kata sandi tidak sama.')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('mengirim PUT /admin/password dan mengosongkan form saat berhasil', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { message: 'Kata sandi berhasil diganti.' }))
    const wrapper = mount(AccountView)

    await fill(wrapper, 'sandi-lama-123', 'sandi-baru-456', 'sandi-baru-456')

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toMatch(/\/admin\/password$/)
    expect(init.method).toBe('PUT')
    expect(init.headers.Authorization).toBe('Bearer 1|abc')
    expect(JSON.parse(init.body)).toEqual({
      current_password: 'sandi-lama-123',
      password: 'sandi-baru-456',
      password_confirmation: 'sandi-baru-456',
    })
    expect(wrapper.find('[role="status"]').text()).toBe('Kata sandi berhasil diganti.')
    expect(wrapper.find('#current-password').element.value).toBe('')
  })

  it('error 422 dari server tampil di kolom yang benar', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(422, {
        message: 'invalid',
        errors: { current_password: ['Kata sandi lama tidak cocok.'] },
      }),
    )
    const wrapper = mount(AccountView)

    await fill(wrapper, 'salah-tebak', 'sandi-baru-456', 'sandi-baru-456')

    expect(wrapper.find('#current-password-error').text()).toBe('Kata sandi lama tidak cocok.')
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })

  it('kesalahan server tampil sebagai pesan umum', async () => {
    fetchMock.mockResolvedValue(jsonResponse(500, { message: 'Server Error' }))
    const wrapper = mount(AccountView)

    await fill(wrapper, 'sandi-lama-123', 'sandi-baru-456', 'sandi-baru-456')

    expect(wrapper.find('[role="alert"]').text()).toContain('kesalahan pada server')
  })
})
