import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SLOW_MS, useApiSimulator } from '../useApiSimulator'

const { mode, install, uninstall } = useApiSimulator()
let real

beforeEach(() => {
  real = vi.fn(async () => new Response('asli'))
  vi.stubGlobal('fetch', real)
  install()
})
afterEach(() => {
  uninstall()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('useApiSimulator', () => {
  it('meneruskan semua permintaan saat normal', async () => {
    expect(await (await window.fetch('/api/members')).text()).toBe('asli')
  })

  it('gagal hanya untuk pembacaan data publik', async () => {
    mode.value = 'fail'
    expect((await window.fetch('/api/members')).status).toBe(500)
    expect((await window.fetch('/api/projects/gatra?x=1')).status).toBe(500)

    expect((await window.fetch('/api/admin/members')).status).toBe(200)
    expect((await window.fetch('/api/features')).status).toBe(200)
    expect((await window.fetch('/api/members', { method: 'POST' })).status).toBe(200)
  })

  it('kosong membalas daftar tanpa isi', async () => {
    mode.value = 'empty'
    expect(await (await window.fetch('/api/members')).json()).toEqual({
      data: [],
      meta: { total: 0 },
    })
    expect(real).not.toHaveBeenCalled()
  })

  it('lambat menunda, dan selesai lebih cepat bila keadaannya diganti', async () => {
    vi.useFakeTimers()
    mode.value = 'slow'
    const first = window.fetch('/api/members')
    await vi.advanceTimersByTimeAsync(SLOW_MS - 200)
    expect(real).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(300)
    await first
    expect(real).toHaveBeenCalledTimes(1)

    const second = window.fetch('/api/members')
    mode.value = 'fail'
    await vi.advanceTimersByTimeAsync(100)
    expect((await second).status).toBe(500)
  })

  it('uninstall mengembalikan fetch asli dan keadaan normal', () => {
    mode.value = 'fail'
    uninstall()
    expect(window.fetch).toBe(real)
    expect(mode.value).toBe('normal')
  })
})
