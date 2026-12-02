import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  useApi,
  apiFetch,
  buildUrl,
  toFieldErrors,
  setAuthToken,
  authToken,
  onUnauthorized,
} from '../useApi'
import { useProjects } from '../useProjects'
import { useMembers } from '../useMembers'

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
  setAuthToken(null)
  onUnauthorized(null)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('buildUrl', () => {
  it('menggabungkan base URL dan membuang query kosong', () => {
    const url = buildUrl('/projects', { category: 'web', featured: 1, search: '' })
    expect(url).toMatch(/\/projects\?category=web&featured=1$/)
  })
})

describe('toFieldErrors', () => {
  it('mengambil pesan pertama tiap kolom', () => {
    expect(toFieldErrors({ email: ['Email wajib diisi.', 'lain'], name: ['Nama wajib.'] })).toEqual(
      {
        email: 'Email wajib diisi.',
        name: 'Nama wajib.',
      },
    )
  })
})

describe('apiFetch', () => {
  it('mengirim header Authorization Bearer bila ada token', async () => {
    setAuthToken('abc123')
    fetchMock.mockResolvedValue(jsonResponse(200, { ok: true }))

    await apiFetch('/admin/me')

    const [, init] = fetchMock.mock.calls[0]
    expect(init.headers.Authorization).toBe('Bearer abc123')
    expect(init.headers.Accept).toBe('application/json')
  })

  it('mengirim body JSON untuk POST', async () => {
    fetchMock.mockResolvedValue(jsonResponse(201, { data: { id: 1 } }))
    await apiFetch('/messages', { method: 'POST', body: { name: 'Budi' } })

    const [, init] = fetchMock.mock.calls[0]
    expect(init.method).toBe('POST')
    expect(init.body).toBe('{"name":"Budi"}')
    expect(init.headers['Content-Type']).toBe('application/json')
  })

  it('401 menghapus token dan memanggil handler logout', async () => {
    setAuthToken('kedaluwarsa')
    const handler = vi.fn()
    onUnauthorized(handler)
    fetchMock.mockResolvedValue(jsonResponse(401, { message: 'Unauthenticated.' }))

    await expect(apiFetch('/admin/me')).rejects.toMatchObject({ status: 401 })
    expect(authToken.value).toBeNull()
    expect(handler).toHaveBeenCalledOnce()
  })

  it.each([
    [404, 'Data tidak ditemukan.'],
    [500, 'Terjadi kesalahan pada server. Coba beberapa saat lagi.'],
    [503, 'Terjadi kesalahan pada server. Coba beberapa saat lagi.'],
  ])('status %i dipetakan ke pesan ramah', async (status, message) => {
    fetchMock.mockResolvedValue(jsonResponse(status, { message: 'raw' }))
    await expect(apiFetch('/x')).rejects.toMatchObject({ status, message })
  })

  it('gagal jaringan menjadi status 0', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(apiFetch('/x')).rejects.toMatchObject({ status: 0 })
  })

  it('204 mengembalikan null', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }))
    expect(await apiFetch('/x', { method: 'DELETE' })).toBeNull()
  })
})

describe('useApi', () => {
  it('mengatur loading lalu menyimpan data', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: [1, 2] }))
    const api = useApi()

    const pending = api.get('/projects')
    expect(api.loading.value).toBe(true)
    await pending

    expect(api.loading.value).toBe(false)
    expect(api.data.value).toEqual({ data: [1, 2] })
    expect(api.error.value).toBeNull()
  })

  it('422 diubah menjadi error per kolom', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(422, {
        message: 'The email field is required.',
        errors: { email: ['Email wajib diisi.'], body: ['Pesan minimal 10 karakter.'] },
      }),
    )
    const api = useApi()

    const result = await api.post('/messages', {})

    expect(result).toBeNull()
    expect(api.error.value.status).toBe(422)
    expect(api.fieldErrors.value).toEqual({
      email: 'Email wajib diisi.',
      body: 'Pesan minimal 10 karakter.',
    })
  })
})

describe('composable turunan', () => {
  it('useProjects memakai useApi dan meneruskan filter', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: [{ slug: 'a' }], meta: { total: 1 } }))
    const { projects, meta, fetchProjects } = useProjects()

    await fetchProjects({ category: 'web' })

    expect(fetchMock.mock.calls[0][0]).toMatch(/\/projects\?category=web$/)
    expect(projects.value).toEqual([{ slug: 'a' }])
    expect(meta.value).toEqual({ total: 1 })
  })

  it('useMembers mengembalikan daftar anggota', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: [{ slug: 'fathin' }] }))
    const { members, fetchMembers } = useMembers()

    await fetchMembers()

    expect(fetchMock.mock.calls[0][0]).toMatch(/\/members$/)
    expect(members.value).toEqual([{ slug: 'fathin' }])
  })
})
