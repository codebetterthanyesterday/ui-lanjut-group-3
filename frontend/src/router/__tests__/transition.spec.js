import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { createRouter, createMemoryHistory } from 'vue-router'
import { routes } from '../routes'
import {
  forgetPageHints,
  LEAVE_TIMEOUT,
  pageDirection,
  pageLeft,
  rememberMembers,
  rememberProjects,
  scrollBehavior,
  wipeFor,
} from '../transition'

const router = createRouter({ history: createMemoryHistory(), routes })
const at = (path) => router.resolve(path)

beforeEach(forgetPageHints)

describe('pageDirection', () => {
  it.each([
    ['/team', '/team/fathin', 'fwd'],
    ['/team/fathin', '/team', 'back'],
    ['/', '/projects', 'fwd'],
    ['/contact', '/team', 'back'],
    ['/team', '/projects', 'fwd'],
    ['/about', '/team', 'fwd'],
  ])('%s -> %s = %s', (from, to, dir) => {
    expect(pageDirection(at(to), at(from))).toBe(dir)
  })
})

describe('wipeFor', () => {
  it('memakai judul dan warna dari meta rute', () => {
    expect(wipeFor(at('/team'))).toEqual({ title: 'Tim', color: 'var(--color-accent-blue)' })
    expect(wipeFor(at('/halaman-asal'))).toEqual({
      title: '404',
      color: 'var(--color-accent-lime)',
    })
  })

  it('halaman detail memakai nama depan anggota / judul proyek dan warna pitanya', () => {
    rememberMembers([{ slug: 'fathin', name: 'Fathin Abrar', tone: 'sage' }])
    rememberProjects({ slug: 'kasir', title: 'Kasir Kopi', tone: 'blue' })
    expect(wipeFor(at('/team/fathin'))).toEqual({
      title: 'Fathin',
      color: 'var(--color-accent-sage)',
    })
    expect(wipeFor(at('/projects/kasir'))).toEqual({
      title: 'Kasir Kopi',
      color: 'var(--color-accent-blue)',
    })
  })

  it('detail yang datanya belum dimuat memakai judul umum', () => {
    expect(wipeFor(at('/team/baru'))).toEqual({
      title: 'Profil Anggota',
      color: 'var(--color-accent-lime)',
    })
  })

  it('halaman admin tidak memakai tirai', () => {
    expect(wipeFor(at('/admin/projects'))).toBeNull()
  })
})

describe('scrollBehavior', () => {
  afterEach(() => vi.useRealTimers())

  it('muat pertama langsung ke posisi tujuan', () => {
    const start = { path: '/', matched: [] }
    expect(scrollBehavior(at('/team'), start, null)).toEqual({ top: 0 })
  })

  it('hash di halaman yang sama langsung ke anchor, query saja tidak menggeser scroll', () => {
    expect(scrollBehavior(at('/about#nilai'), at('/about'), null)).toEqual({
      el: '#nilai',
      behavior: 'smooth',
    })
    expect(scrollBehavior(at('/projects?kategori=web'), at('/projects'), null)).toBe(false)
  })

  it('ganti halaman menunggu halaman lama selesai keluar', async () => {
    const result = scrollBehavior(at('/team'), at('/'), null)
    let settled = null
    result.then((value) => (settled = value))

    await Promise.resolve()
    expect(settled).toBeNull()

    pageLeft()
    await result
    expect(settled).toEqual({ top: 0 })
  })

  it('tombol Back kembali ke posisi tersimpan', async () => {
    const result = scrollBehavior(at('/team'), at('/team/fathin'), { left: 0, top: 640 })
    pageLeft()
    await expect(result).resolves.toEqual({ left: 0, top: 640 })
  })

  it('tetap scroll bila event after-leave tidak datang', async () => {
    vi.useFakeTimers()
    const result = scrollBehavior(at('/about#tim'), at('/'), null)
    vi.advanceTimersByTime(LEAVE_TIMEOUT)
    await expect(result).resolves.toEqual({ el: '#tim', behavior: 'smooth' })
  })

  it('pindah layout (publik ke login admin) tidak menunggu', () => {
    expect(scrollBehavior(at('/admin/login'), at('/'), null)).toEqual({ top: 0 })
  })
})
