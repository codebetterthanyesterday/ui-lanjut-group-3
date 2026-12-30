import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

/** Modulnya singleton, jadi dimuat ulang supaya setiap test mulai dari keadaan awal. */
async function fresh() {
  vi.resetModules()
  const { useFeatures, FEATURES_KEY } = await import('../useFeatures')
  return { ...useFeatures(), KEY: FEATURES_KEY }
}

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('fetch', vi.fn())
})
afterEach(() => vi.unstubAllGlobals())

describe('useFeatures', () => {
  it('nonaktif sebelum server menjawab, lalu mengikuti server', async () => {
    const { features, loadFeatures } = await fresh()
    expect(features.presentation).toBe(false)

    fetch.mockResolvedValueOnce(json(200, { data: { presentation: true, asing: true } }))
    await loadFeatures()

    expect(features).toEqual({ presentation: true })
  })

  it('memakai nilai terakhir saat server mati', async () => {
    localStorage.setItem('portofolio.features', JSON.stringify({ presentation: true }))
    const { features, error, loadFeatures } = await fresh()

    fetch.mockRejectedValueOnce(new TypeError('gagal'))
    await loadFeatures()

    expect(features.presentation).toBe(true)
    expect(error.value.status).toBe(0)
  })

  it('menyimpan lewat API admin dan mengingatnya di perangkat', async () => {
    const { features, setFeature, KEY } = await fresh()
    fetch.mockResolvedValueOnce(json(200, { data: { presentation: true } }))
    await setFeature('presentation', true)

    const [url, options] = fetch.mock.calls[0]
    expect(url).toMatch(/\/admin\/features$/)
    expect(options.method).toBe('PUT')
    expect(JSON.parse(options.body)).toEqual({ presentation: true })
    expect(features.presentation).toBe(true)
    expect(JSON.parse(localStorage.getItem(KEY))).toEqual({ presentation: true })
  })

  it('tidak berubah bila gagal disimpan', async () => {
    const { features, setFeature } = await fresh()
    fetch.mockResolvedValueOnce(json(500, {}))

    await expect(setFeature('presentation', true)).rejects.toThrow('Terjadi kesalahan pada server')
    expect(features.presentation).toBe(false)
  })
})
