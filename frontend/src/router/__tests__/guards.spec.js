import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createRouter, createMemoryHistory } from 'vue-router'
import { routes } from '../routes'
import { authGuard, safeRedirect, roleRedirect } from '../guards'
import { setAuthToken } from '@/composables/useApi'
import { useAuth } from '@/composables/useAuth'

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function makeRouter() {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.beforeEach(authGuard)
  return router
}

let fetchMock

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  useAuth().clearSession()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('authGuard', () => {
  it('tanpa login, /admin dialihkan ke /admin/login dengan ?redirect=', async () => {
    const router = makeRouter()
    await router.push('/admin/projects?status=draft')

    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.redirect).toBe('/admin/projects?status=draft')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('halaman publik tetap terbuka tanpa login', async () => {
    const router = makeRouter()
    await router.push('/projects')
    expect(router.currentRoute.value.name).toBe('projects')
  })

  it('dengan token valid, data admin dimuat lalu halaman admin terbuka', async () => {
    setAuthToken('token-valid')
    fetchMock.mockResolvedValue(jsonResponse(200, { data: { id: 1, name: 'Admin' } }))
    const router = makeRouter()

    await router.push('/admin/members')

    expect(router.currentRoute.value.name).toBe('admin-members')
    expect(useAuth().user.value).toEqual({ id: 1, name: 'Admin' })
  })

  it('token ditolak server (kedaluwarsa) kembali ke login', async () => {
    setAuthToken('token-lama')
    fetchMock.mockResolvedValue(jsonResponse(401, { message: 'Unauthenticated.' }))
    const router = makeRouter()

    await router.push('/admin')

    expect(router.currentRoute.value.name).toBe('login')
    expect(useAuth().isAuthenticated.value).toBe(false)
  })

  it('sudah login lalu membuka /admin/login diarahkan ke dashboard', async () => {
    setAuthToken('token-valid')
    fetchMock.mockResolvedValue(jsonResponse(200, { data: { id: 1, name: 'Admin' } }))
    const router = makeRouter()

    await router.push('/admin/login')

    expect(router.currentRoute.value.name).toBe('admin-dashboard')
  })
})

describe('portal anggota', () => {
  it('anggota hanya masuk portal sendiri', async () => {
    const router = makeRouter()
    setAuthToken('anggota')
    fetchMock.mockResolvedValue(jsonResponse(200, { data: { role: 'member', member_id: 5 } }))
    await router.push('/admin/members')
    expect(router.currentRoute.value.path).toBe('/member')
    await router.push('/member/profile')
    expect(router.currentRoute.value.name).toBe('my-profile')
  })
  it('admin tanpa profil kembali ke ikhtisar admin', async () => {
    const router = makeRouter()
    setAuthToken('admin')
    fetchMock.mockResolvedValue(jsonResponse(200, { data: { role: 'admin', member_id: null } }))
    await router.push('/member')
    expect(router.currentRoute.value.name).toBe('admin-dashboard')
  })
})
describe('safeRedirect', () => {
  it.each([
    ['/admin/projects', '/admin/projects'],
    ['/admin/login', '/admin'],
    ['https://contoh.jahat', '/admin'],
    ['//contoh.jahat', '/admin'],
    ['/projects', '/admin'],
    [undefined, '/admin'],
  ])('%s -> %s', (input, expected) => {
    expect(safeRedirect(input)).toBe(expected)
  })
})

describe('roleRedirect', () => {
  it.each([
    ['/member/profile', { role: 'member' }, '/member/profile'],
    ['/admin/messages', { role: 'member' }, '/member'],
    ['/admin/messages', { role: 'admin' }, '/admin/messages'],
    ['/member/profile', { role: 'admin', member_id: 5 }, '/admin'],
    ['//evil.test', { role: 'admin' }, '/admin'],
    ['/admin/login', { role: 'admin' }, '/admin'],
  ])('%s -> %s', (value, user, expected) => {
    expect(roleRedirect(value, user)).toBe(expected)
  })
})
