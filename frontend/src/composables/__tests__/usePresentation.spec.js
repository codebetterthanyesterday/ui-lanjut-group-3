import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

const json = (body) =>
  new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } })

async function fresh(enabled) {
  vi.resetModules()
  localStorage.setItem('portofolio.features', JSON.stringify({ presentation: enabled }))
  const { useFeatures } = await import('../useFeatures')
  const { usePresentation, PRESENTATION_KEY } = await import('../usePresentation')
  return { ...usePresentation(), ...useFeatures(), KEY: PRESENTATION_KEY }
}

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('fetch', vi.fn())
})
afterEach(() => vi.unstubAllGlobals())

describe('usePresentation', () => {
  it('tidak bisa dinyalakan bila fiturnya nonaktif di Pengaturan', async () => {
    const { available, active, toggle } = await fresh(false)
    toggle()
    expect(available.value).toBe(false)
    expect(active.value).toBe(false)
  })

  it('toggle menyalakan dan mematikan, dan pilihannya diingat', async () => {
    const { active, toggle, step, KEY } = await fresh(true)
    expect(active.value).toBe(false)

    toggle()
    step.value = 3
    await nextTick()
    expect(active.value).toBe(true)
    expect(JSON.parse(localStorage.getItem(KEY))).toMatchObject({ active: true, step: 3 })

    toggle()
    expect(active.value).toBe(false)
  })

  it('panel tertutup saat fitur dimatikan dan tidak muncul sendiri saat dinyalakan lagi', async () => {
    const { active, available, toggle, setFeature } = await fresh(true)
    toggle()

    fetch.mockResolvedValueOnce(json({ data: { presentation: false } }))
    await setFeature('presentation', false)
    expect(active.value).toBe(false)

    fetch.mockResolvedValueOnce(json({ data: { presentation: true } }))
    await setFeature('presentation', true)
    expect(available.value).toBe(true)
    expect(active.value).toBe(false)
  })
})
