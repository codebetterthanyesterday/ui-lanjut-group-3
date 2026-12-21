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

  it('memisahkan profil dan keamanan menjadi dua bagian berlabel', () => {
    const wrapper = mount(AccountView)
    const panels = wrapper.findAll('.account-grid > .account-panel')
    expect(panels).toHaveLength(2)
    expect(panels[0].attributes('aria-labelledby')).toBe('profile-title')
    expect(panels[0].find('#profile-title').text()).toBe('Profil akun')
    expect(panels[1].attributes('aria-labelledby')).toBe('security-title')
    expect(panels[1].find('#security-title').text()).toBe('Ganti kata sandi')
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

  describe('foto profil (E10-08)', () => {
    const pick = async (wrapper) => {
      const input = wrapper.find('.avatar-panel input[type="file"]')
      const file = new File(['jpg'], 'saya.jpg', { type: 'image/jpeg' })
      Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
      await input.trigger('change')
      await flushPromises()
    }

    it('unggah foto lalu langsung disimpan lewat PUT /admin/profile; useAuth ikut diperbarui', async () => {
      const avatar = { id: 5, url: '/m/saya.jpg', alt: 'Foto Fathin', width: 300, height: 300 }
      fetchMock
        .mockResolvedValueOnce(
          jsonResponse(201, { data: { id: 5, url: '/m/saya.jpg', alt_text: 'Foto Fathin' } }),
        )
        .mockResolvedValueOnce(
          jsonResponse(200, {
            data: {
              id: 1,
              name: 'Fathin',
              email: 'admin@portofolio.test',
              avatar_media_id: 5,
              avatar,
            },
          }),
        )
      const wrapper = mount(AccountView)
      expect(wrapper.find('.avatar-panel .initials').attributes('data-initials')).toBe('F')

      await pick(wrapper)
      expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/admin\/media$/)
      expect(String(fetchMock.mock.calls[1][0])).toMatch(/\/admin\/profile$/)
      expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ avatar_media_id: 5 })
      expect(useAuth().user.value.avatar.url).toBe('/m/saya.jpg')
      expect(wrapper.find('.avatar-panel img').attributes('src')).toBe('/m/saya.jpg')
    })

    it('Lepas mengirim avatar_media_id null dan kembali ke inisial', async () => {
      useAuth().user.value = {
        id: 1,
        name: 'Fathin',
        email: 'admin@portofolio.test',
        avatar_media_id: 5,
        avatar: { id: 5, url: '/m/saya.jpg', alt: '' },
      }
      fetchMock.mockResolvedValueOnce(
        jsonResponse(200, {
          data: {
            id: 1,
            name: 'Fathin',
            email: 'admin@portofolio.test',
            avatar_media_id: null,
            avatar: null,
          },
        }),
      )
      const wrapper = mount(AccountView)
      await wrapper.find('[aria-label="Lepas foto Fathin"]').trigger('click')
      await flushPromises()
      expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ avatar_media_id: null })
      expect(wrapper.find('.avatar-panel .initials').attributes('data-initials')).toBe('F')
    })
  })
})
