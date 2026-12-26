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

describe('useApi: kondisi gagal dan pembatalan', () => {
  it('fetch gagal (jaringan putus) menjadi state error, loading kembali false', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    const api = useApi()

    const result = await api.get('/projects')

    expect(result).toBeNull()
    expect(api.loading.value).toBe(false)
    expect(api.data.value).toBeNull()
    expect(api.error.value.status).toBe(0)
    expect(api.error.value.message).toMatch(/Tidak dapat terhubung/)
  })

  it('error lama dibersihkan saat permintaan berikutnya berhasil', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(500, {}))
      .mockResolvedValueOnce(jsonResponse(200, { data: [] }))
    const api = useApi()

    await api.get('/projects')
    expect(api.error.value.status).toBe(500)

    await api.get('/projects')
    expect(api.error.value).toBeNull()
    expect(api.data.value).toEqual({ data: [] })
  })

  it('permintaan baru membatalkan permintaan lama (hasil lama tidak menimpa)', async () => {
    let resolveFirst
    fetchMock
      .mockImplementationOnce(
        (url, init) =>
          new Promise((resolve, reject) => {
            resolveFirst = resolve
            init.signal.addEventListener('abort', () =>
              reject(new DOMException('aborted', 'AbortError')),
            )
          }),
      )
      .mockResolvedValueOnce(jsonResponse(200, { data: ['baru'] }))
    const api = useApi()

    const first = api.get('/projects', { search: 'la' })
    const second = api.get('/projects', { search: 'lama' })

    expect(await first).toBeNull()
    await second
    resolveFirst?.(jsonResponse(200, { data: ['lama'] }))

    expect(api.data.value).toEqual({ data: ['baru'] })
    expect(api.error.value).toBeNull()
    expect(api.loading.value).toBe(false)
  })

  it('404 tidak memicu logout', async () => {
    setAuthToken('masih-berlaku')
    const handler = vi.fn()
    onUnauthorized(handler)
    fetchMock.mockResolvedValue(jsonResponse(404, { message: 'Not Found' }))

    await useApi().get('/projects/tidak-ada')

    expect(handler).not.toHaveBeenCalled()
    expect(authToken.value).toBe('masih-berlaku')
  })

  it('FormData dikirim apa adanya tanpa Content-Type JSON', async () => {
    fetchMock.mockResolvedValue(jsonResponse(201, { data: { id: 9 } }))
    const body = new FormData()
    body.append('file', new Blob(['x']), 'foto.png')

    await useApi().post('/admin/media', body)

    const [, init] = fetchMock.mock.calls[0]
    expect(init.body).toBe(body)
    expect(init.headers['Content-Type']).toBeUndefined()
  })

  it.each([
    ['put', 'PUT'],
    ['patch', 'PATCH'],
  ])('%s mengirim metode %s dengan body JSON', async (fn, method) => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: {} }))
    await useApi()[fn]('/admin/projects/1', { title: 'Baru' })

    const [, init] = fetchMock.mock.calls[0]
    expect(init.method).toBe(method)
    expect(init.body).toBe('{"title":"Baru"}')
  })

  it('del mengirim DELETE tanpa body', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }))
    await useApi().del('/admin/projects/1')

    const [, init] = fetchMock.mock.calls[0]
    expect(init.method).toBe('DELETE')
    expect(init).not.toHaveProperty('body')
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

describe('useApi: permintaan tulis bersamaan', () => {
  it('tidak saling membatalkan dan masing-masing mendapat hasilnya', async () => {
    const answers = []
    fetchMock.mockImplementation(
      (url, { signal }) =>
        new Promise((resolve, reject) => {
          signal.addEventListener('abort', () => reject(new DOMException('batal', 'AbortError')))
          answers.push(resolve)
        }),
    )
    const api = useApi()
    const first = api.patch('/admin/projects/1', {})
    const second = api.patch('/admin/projects/2', {})
    await vi.waitFor(() => expect(answers).toHaveLength(2))

    answers[1](jsonResponse(200, { data: { id: 2 } }))
    expect(await second).toEqual({ data: { id: 2 } })
    expect(api.loading.value).toBe(true)
    answers[0](jsonResponse(200, { data: { id: 1 } }))
    expect(await first).toEqual({ data: { id: 1 } })
    expect(api.loading.value).toBe(false)
    expect(api.error.value).toBeNull()
  })
})
