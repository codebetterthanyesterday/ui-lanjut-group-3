import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import AccessView from '../AccessView.vue'
import { routes } from '@/router/routes'
import { setAuthToken } from '@/composables/useApi'

let fetchMock
beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  setAuthToken(null)
})
afterEach(() => vi.unstubAllGlobals())

async function render(path) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push(path)
  await router.isReady()
  return mount(AccessView, { global: { plugins: [router] } })
}

const response = (body, status = 200) =>
  new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

describe('akses akun', () => {
  it('lupa kata sandi memakai layout login dan menampilkan hasil netral', async () => {
    fetchMock.mockResolvedValue(response(null, 204))
    const wrapper = await render('/forgot-password')
    expect(wrapper.find('.auth-intro').exists()).toBe(true)
    expect(wrapper.find('.form-heading h1').text()).toBe('Lupa kata sandi.')
    await wrapper.find('#access-email').setValue('anggota@example.test')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/auth\/forgot-password$/)
    expect(wrapper.find('[role=status]').text()).toContain('Jika akun aktif')
  })

  it('reset memakai token URL, email, dan konfirmasi kata sandi', async () => {
    fetchMock.mockResolvedValue(response(null, 204))
    const wrapper = await render('/reset-password/token123?email=anggota%40example.test')
    expect(wrapper.find('#access-email').element.value).toBe('anggota@example.test')
    await wrapper.find('#access-password').setValue('password123')
    await wrapper.find('#access-confirmation').setValue('password123')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/auth\/reset-password$/)
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      email: 'anggota@example.test',
      token: 'token123',
      password: 'password123',
      password_confirmation: 'password123',
    })
    expect(wrapper.find('[role=status]').text()).toContain('Kata sandi tersimpan')
  })

  it('error validasi password tampil pada kolom yang sesuai', async () => {
    fetchMock.mockResolvedValue(
      response({ message: 'Invalid', errors: { password: ['Tautan tidak berlaku.'] } }, 422),
    )
    const wrapper = await render('/reset-password/token123')
    await wrapper.find('#access-email').setValue('anggota@example.test')
    await wrapper.find('#access-password').setValue('password123')
    await wrapper.find('#access-confirmation').setValue('password123')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.find('#access-password-error').text()).toBe('Tautan tidak berlaku.')
  })
})
