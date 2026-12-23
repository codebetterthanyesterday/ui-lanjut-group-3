import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import MemberAccess from '../MemberAccess.vue'
import { useAuth } from '@/composables/useAuth'
import { setAuthToken } from '@/composables/useApi'

const member = { id: 5, email: 'anggota@test.example', version: 3, draft_version: 2 }
const empty = { account: null, invitation: null, proposals: [], activity: [], history: [] }
const active = {
  ...empty,
  account: { email: member.email, role: 'member', active: true, last_login_at: null },
}
const response = (data, status = 200) =>
  new Response(status === 204 ? null : JSON.stringify(data), { status })
const button = (wrapper, text) => wrapper.findAll('button').find((item) => item.text() === text)

let fetchMock
enableAutoUnmount(afterEach)

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  setAuthToken('admin-token')
  useAuth().user.value = { email: 'admin@test.example', role: 'admin' }
})

afterEach(() => {
  useAuth().clearSession()
  vi.unstubAllGlobals()
})

function render() {
  return mount(MemberAccess, {
    props: { member },
    global: { stubs: { teleport: true, RouterLink: true } },
  })
}

async function open(wrapper) {
  await wrapper.find('h2 button').trigger('click')
  await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
  await flushPromises()
}

describe('MemberAccess', () => {
  it('memuat akun hanya ketika panel dibuka dan menampilkan formulir undangan', async () => {
    fetchMock.mockResolvedValueOnce(response(empty))
    const wrapper = render()
    expect(fetchMock).not.toHaveBeenCalled()
    await open(wrapper)
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/admin\/members\/5\/account$/)
    expect(wrapper.find('.status-pill').text()).toBe('Belum terhubung')
    expect(wrapper.find('input[type=email]').element.value).toBe(member.email)
    expect(wrapper.text()).toContain('Belum ada usulan proyek.')
    expect(wrapper.text()).toContain('Belum ada aktivitas akun.')
    expect(wrapper.text()).toContain('Belum ada revisi profil.')
  })

  it('mengirim ulang undangan serta menampilkan status dan tanggal aktivasi', async () => {
    const invited = {
      ...empty,
      invitation: { email: member.email, expires_at: '2026-12-21T10:00:00+07:00' },
    }
    fetchMock
      .mockResolvedValueOnce(response(invited))
      .mockResolvedValueOnce(response(null, 204))
      .mockResolvedValueOnce(response(invited))
    const wrapper = render()
    await open(wrapper)
    expect(wrapper.find('.status-pill').text()).toBe('Menunggu aktivasi')
    expect(wrapper.find('.invitation-note').text()).toContain('membatalkan tautan lama')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/invite$/)
    expect(fetchMock.mock.calls[1][1].method).toBe('POST')
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ email: member.email })
  })

  it('menampilkan validasi email dari server pada kolom yang tepat', async () => {
    fetchMock
      .mockResolvedValueOnce(response(empty))
      .mockResolvedValueOnce(response({ errors: { email: ['Email tidak valid.'] } }, 422))
    const wrapper = render()
    await open(wrapper)
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.find('.field .err').text()).toBe('Email tidak valid.')
    expect(wrapper.find('input[type=email]').attributes('aria-invalid')).toBe('true')
  })

  it('menampilkan sesi, status akun dan dialog konfirmasi; batal tidak mengubah data', async () => {
    fetchMock.mockResolvedValueOnce(response(active))
    const wrapper = render()
    await open(wrapper)
    expect(wrapper.find('.status-pill').text()).toBe('Aktif')
    expect(wrapper.find('.account-meta').text()).toContain('Login terakhir')
    await button(wrapper, 'Nonaktifkan').trigger('click')
    expect(wrapper.find('[role=dialog]').attributes('aria-label')).toBe('Nonaktifkan akun?')
    expect(wrapper.find('[role=dialog]').text()).toContain('seluruh sesi aktif akan dicabut')
    await button(wrapper, 'Batal').trigger('click')
    expect(wrapper.find('[role=dialog]').exists()).toBe(false)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('menonaktifkan akun setelah konfirmasi dan menyegarkan status', async () => {
    const inactive = { ...active, account: { ...active.account, active: false } }
    fetchMock
      .mockResolvedValueOnce(response(active))
      .mockResolvedValueOnce(response(null, 204))
      .mockResolvedValueOnce(response(inactive))
    const wrapper = render()
    await open(wrapper)
    await button(wrapper, 'Nonaktifkan').trigger('click')
    await wrapper.find('[role=dialog] button.danger').trigger('click')
    await flushPromises()
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ action: 'disable' })
    expect(fetchMock.mock.calls[1][1].method).toBe('PATCH')
    expect(wrapper.find('.status-pill').text()).toBe('Nonaktif')
    expect(button(wrapper, 'Aktifkan')).toBeTruthy()
    expect(button(wrapper, 'Kirim tautan reset')).toBeUndefined()
  })

  it('mempertahankan usulan, aktivitas dan pemulihan revisi dengan versi profil', async () => {
    const data = {
      ...active,
      proposals: [{ id: 7, title: 'Portofolio', summary: 'Aplikasi web', status: 'converted' }],
      activity: [{ id: 1, action: 'Akun diaktifkan', created_at: '2026-12-20T08:00:00Z' }],
      history: [{ id: 9, created_at: '2026-12-20T08:00:00Z' }],
    }
    fetchMock
      .mockResolvedValueOnce(response(data))
      .mockResolvedValueOnce(response(null, 204))
      .mockResolvedValueOnce(response(data))
    const wrapper = render()
    await open(wrapper)
    expect(wrapper.find('.proposal').text()).toContain('Menjadi proyek')
    expect(wrapper.find('.record-list').text()).toContain('Akun diaktifkan')
    await button(wrapper, 'Pulihkan sebagai draf').trigger('click')
    await wrapper.find('[role=dialog] button.primary').trigger('click')
    await flushPromises()
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/revisions\/9\/restore$/)
    expect(fetchMock.mock.calls[1][1].method).toBe('POST')
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ version: 3, draft_version: 2 })
  })

  it('menampilkan error pemuatan dan menyediakan percobaan ulang', async () => {
    fetchMock.mockResolvedValueOnce(response({}, 503)).mockResolvedValueOnce(response(active))
    const wrapper = render()
    await open(wrapper)
    expect(wrapper.text()).toContain('Gagal memuat akses')
    await button(wrapper, 'Coba lagi').trigger('click')
    await flushPromises()
    expect(wrapper.find('.status-pill').text()).toBe('Aktif')
  })
})
