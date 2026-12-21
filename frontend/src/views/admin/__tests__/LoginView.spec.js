import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { routes } from '@/router/routes'
import { authGuard } from '@/router/guards'
import { useAuth } from '@/composables/useAuth'
import App from '@/App.vue'

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

let fetchMock

async function mountAt(path) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.beforeEach(authGuard)
  router.push(path)
  await router.isReady()
  const wrapper = mount(App, { global: { plugins: [router] } })
  await flushPromises()
  return { wrapper, router }
}

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  useAuth().clearSession()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('LoginView', () => {
  it('validasi lokal: kolom kosong tidak memanggil API', async () => {
    const { wrapper } = await mountAt('/admin/login')

    await wrapper.find('form').trigger('submit')

    expect(wrapper.find('#login-email-error').text()).toBe('Email wajib diisi.')
    expect(wrapper.find('#login-password-error').text()).toBe('Kata sandi wajib diisi.')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('show/hide menjaga nilai kata sandi dan tombol tetap bisa diakses', async () => {
    const { wrapper } = await mountAt('/login')
    const input = wrapper.find('#login-password')
    await input.setValue('rahasia-123')
    const reveal = wrapper.find('.reveal-toggle')
    expect(reveal.attributes('aria-pressed')).toBe('false')
    await reveal.trigger('click')
    expect(input.attributes('type')).toBe('text')
    expect(input.element.value).toBe('rahasia-123')
    expect(reveal.attributes('aria-label')).toBe('Sembunyikan kata sandi')
    await reveal.trigger('click')
    expect(input.attributes('type')).toBe('password')
    expect(wrapper.find('.slide-submit').attributes('type')).toBe('submit')
    expect(wrapper.find('.slide-submit').attributes('aria-label')).toBe('Masuk')
  })

  it('kredensial salah menampilkan pesan di atas form', async () => {
    fetchMock.mockResolvedValue(jsonResponse(401, { message: 'Email atau kata sandi salah.' }))
    const { wrapper } = await mountAt('/admin/login')

    await wrapper.find('#login-email').setValue('admin@portofolio.test')
    await wrapper.find('#login-password').setValue('salah')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toBe('Email atau kata sandi salah.')
  })

  it('error 422 dari server tampil di kolom yang benar', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(422, { message: 'x', errors: { email: ['Format email tidak valid.'] } }),
    )
    const { wrapper } = await mountAt('/admin/login')

    await wrapper.find('#login-email').setValue('bukan-email')
    await wrapper.find('#login-password').setValue('x')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.find('#login-email-error').text()).toBe('Format email tidak valid.')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })

  it('login berhasil kembali ke halaman tujuan (?redirect=)', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, { token: '1|abc', user: { id: 1, name: 'Admin' } }),
    )
    const { wrapper, router } = await mountAt('/admin/messages')
    expect(router.currentRoute.value.name).toBe('login')

    await wrapper.find('#login-email').setValue('admin@portofolio.test')
    await wrapper.find('#login-password').setValue('password')
    await wrapper.find('form').trigger('submit')

    // Navigasi memuat komponen secara lazy, tunggu sampai selesai.
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/admin/messages'))
    await flushPromises()
    expect(wrapper.find('.admin-layout').exists()).toBe(true)
  })

  it('admin dan anggota menggunakan endpoint login yang sama', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, { token: 'member-token', user: { id: 2, role: 'member', member_id: 5 } }),
    )
    const { wrapper, router } = await mountAt('/login?redirect=/admin/messages')
    await wrapper.find('#login-email').setValue('anggota@portofolio.test')
    await wrapper.find('#login-password').setValue('password')
    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/member'))
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/auth\/login$/)
  })

  it('tombol Keluar di AdminLayout meminta konfirmasi lalu mengakhiri sesi', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { token: '1|abc', user: { id: 1, name: 'Admin' } }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    await useAuth().login({ email: 'a@b.c', password: 'x' })
    const { wrapper, router } = await mountAt('/admin')

    await wrapper.find('button.logout').trigger('click')
    // Konfirmasi lewat modal (di-teleport ke body)
    document.body.querySelector('.confirm-logout').click()

    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('login'))
    expect(useAuth().isAuthenticated.value).toBe(false)
  })
})
