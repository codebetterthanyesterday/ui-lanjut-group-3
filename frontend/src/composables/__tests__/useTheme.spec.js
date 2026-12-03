import { describe, it, expect, beforeEach, vi } from 'vitest'
import { nextTick } from 'vue'

// useTheme menyimpan state singleton, jadi modul dimuat ulang di tiap tes.
async function loadTheme() {
  vi.resetModules()
  const mod = await import('../useTheme')
  return mod
}

function mockSystemDark(dark) {
  vi.stubGlobal('matchMedia', (query) => ({
    matches: query.includes('dark') ? dark : !dark,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
}

beforeEach(() => {
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
  vi.unstubAllGlobals()
  mockSystemDark(false)
})

describe('useTheme', () => {
  it('default "system" tanpa atribut data-theme', async () => {
    const { useTheme } = await loadTheme()
    const { theme, resolvedTheme } = useTheme()

    expect(theme.value).toBe('system')
    expect(resolvedTheme.value).toBe('light')
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
  })

  it('mode sistem mengikuti preferensi gelap perangkat', async () => {
    mockSystemDark(true)
    const { useTheme } = await loadTheme()

    expect(useTheme().resolvedTheme.value).toBe('dark')
  })

  it('setTheme("dark") memasang data-theme dan menyimpannya ke localStorage', async () => {
    const { useTheme, THEME_KEY } = await loadTheme()
    const { setTheme, resolvedTheme } = useTheme()

    setTheme('dark')
    await nextTick()

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem(THEME_KEY)).toBe('dark')
    expect(resolvedTheme.value).toBe('dark')
  })

  it('membaca tema tersimpan saat aplikasi dibuka lagi', async () => {
    localStorage.setItem('portofolio.theme', 'light')
    const { useTheme } = await loadTheme()

    expect(useTheme().theme.value).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('cycleTheme berputar sistem -> terang -> gelap -> sistem', async () => {
    const { useTheme, THEME_KEY } = await loadTheme()
    const { theme, cycleTheme } = useTheme()

    cycleTheme()
    expect(theme.value).toBe('light')
    cycleTheme()
    expect(theme.value).toBe('dark')
    cycleTheme()
    await nextTick()
    expect(theme.value).toBe('system')
    expect(localStorage.getItem(THEME_KEY)).toBeNull()
  })

  it('mengabaikan nilai tidak dikenal', async () => {
    localStorage.setItem('portofolio.theme', 'ungu')
    const { useTheme } = await loadTheme()
    const { theme, setTheme } = useTheme()

    expect(theme.value).toBe('system')
    setTheme('neon')
    expect(theme.value).toBe('system')
  })
})
