import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { useAuth } from '../useAuth'
import { authToken, apiFetch } from '../useApi'

function jsonResponse(status, body) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

let fetchMock

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  useAuth().clearSession()
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('useAuth', () => {
  it('login berhasil menyimpan token, masa berlaku, dan data admin', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, {
        token: '1|abc',
        expires_at: '2099-01-01T00:00:00+07:00',
        user: { id: 1, name: 'Admin', email: 'admin@portofolio.test' },
      }),
    )
    const auth = useAuth()

    const ok = await auth.login({ email: 'admin@portofolio.test', password: 'password' })

    expect(ok).toBe(true)
    expect(authToken.value).toBe('1|abc')
    expect(localStorage.getItem('portofolio.token')).toBe('1|abc')
    expect(auth.user.value.name).toBe('Admin')
    expect(auth.isAuthenticated.value).toBe(true)
  })

  it('kredensial salah (401) memberi pesan jelas tanpa menyimpan token', async () => {
    fetchMock.mockResolvedValue(jsonResponse(401, { message: 'Email atau kata sandi salah.' }))
    const auth = useAuth()

    const ok = await auth.login({ email: 'admin@portofolio.test', password: 'salah' })

    expect(ok).toBe(false)
    expect(auth.error.value.message).toBe('Email atau kata sandi salah.')
    expect(auth.isAuthenticated.value).toBe(false)
  })

  it('422 diteruskan sebagai error per kolom', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(422, { message: 'invalid', errors: { email: ['Format email tidak valid.'] } }),
    )
    const auth = useAuth()

    await auth.login({ email: 'x', password: 'y' })

    expect(auth.fieldErrors.value).toEqual({ email: 'Format email tidak valid.' })
  })

  it('token yang lewat masa berlaku dianggap belum login', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, { token: '1|abc', expires_at: '2026-01-01T10:00:00Z', user: { id: 1 } }),
    )
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-01T09:00:00Z'))
    const auth = useAuth()
    await auth.login({ email: 'a@b.c', password: 'x' })
    expect(auth.isAuthenticated.value).toBe(true)

    vi.setSystemTime(new Date('2026-01-01T11:00:00Z'))
    expect(await auth.fetchMe()).toBe(false)
    expect(auth.isAuthenticated.value).toBe(false)
  })

  it('logout memanggil API lalu membersihkan sesi lokal', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { token: '1|abc', user: { id: 1 } }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    const auth = useAuth()
    await auth.login({ email: 'a@b.c', password: 'x' })

    await auth.logout()

    const [url, init] = fetchMock.mock.calls[1]
    expect(url).toMatch(/\/admin\/logout$/)
    expect(init.headers.Authorization).toBe('Bearer 1|abc')
    expect(authToken.value).toBeNull()
    expect(auth.user.value).toBeNull()
  })

  it('logout tetap membersihkan sesi walau server gagal', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { token: '1|abc', user: { id: 1 } }))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
    const auth = useAuth()
    await auth.login({ email: 'a@b.c', password: 'x' })

    await auth.logout()

    expect(auth.isAuthenticated.value).toBe(false)
  })

  it('fetchMe memuat data admin dari token yang tersimpan', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { token: '1|abc', user: { id: 1 } }))
      .mockResolvedValueOnce(jsonResponse(200, { data: { id: 1, name: 'Fathin' } }))
    const auth = useAuth()
    await auth.login({ email: 'a@b.c', password: 'x' })
    auth.user.value = null // seperti setelah halaman dimuat ulang

    expect(await auth.fetchMe()).toBe(true)
    expect(auth.user.value.name).toBe('Fathin')
  })

  it('fetchMe tanpa token tidak memanggil API', async () => {
    expect(await useAuth().fetchMe()).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('balasan 401 dari panggilan API mana pun mengosongkan sesi', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { token: '1|abc', user: { id: 1 } }))
      .mockResolvedValueOnce(jsonResponse(401, { message: 'Unauthenticated.' }))
    const auth = useAuth()
    await auth.login({ email: 'a@b.c', password: 'x' })

    await expect(apiFetch('/admin/projects')).rejects.toMatchObject({ status: 401 })

    expect(auth.isAuthenticated.value).toBe(false)
    expect(auth.user.value).toBeNull()
    expect(localStorage.getItem('portofolio.token')).toBeNull()
  })

  it('error login sebelumnya hilang saat login berikutnya berhasil', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(401, { message: 'x' }))
      .mockResolvedValueOnce(jsonResponse(200, { token: '1|abc', user: { id: 1 } }))
    const auth = useAuth()

    await auth.login({ email: 'a@b.c', password: 'salah' })
    expect(auth.error.value).not.toBeNull()

    await auth.login({ email: 'a@b.c', password: 'benar' })
    expect(auth.error.value).toBeNull()
    expect(auth.fieldErrors.value).toEqual({})
  })

  it('tombol login nonaktif selama permintaan berjalan (loading)', async () => {
    let resolve
    fetchMock.mockReturnValue(new Promise((r) => (resolve = r)))
    const auth = useAuth()

    const pending = auth.login({ email: 'a@b.c', password: 'x' })
    expect(auth.loading.value).toBe(true)

    resolve(jsonResponse(200, { token: '1|abc', user: { id: 1 } }))
    await pending
    expect(auth.loading.value).toBe(false)
  })
})
