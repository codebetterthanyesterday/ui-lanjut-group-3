import { computed, ref, watch } from 'vue'

/**
 * Tema tampilan: 'system' (ikut pengaturan perangkat), 'light', atau 'dark'.
 * State singleton (ditaruh di luar fungsi) supaya semua komponen berbagi satu nilai,
 * sama seperti pola useEvents di Modul 4.
 */
export const THEME_KEY = 'portofolio.theme'
export const THEMES = ['system', 'light', 'dark']

function readSaved() {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    return THEMES.includes(saved) ? saved : 'system'
  } catch {
    return 'system'
  }
}

function systemPrefersDark() {
  return (
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches
  )
}

const theme = ref(readSaved())
const systemDark = ref(systemPrefersDark())

if (typeof window !== 'undefined' && window.matchMedia) {
  window
    .matchMedia('(prefers-color-scheme: dark)')
    .addEventListener?.('change', (e) => (systemDark.value = e.matches))
}

/** Pasang atribut data-theme di <html>; tanpa atribut = ikut sistem (lihat tokens.css). */
function applyTheme(value) {
  const root = document.documentElement
  if (value === 'system') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', value)
}

watch(
  theme,
  (value) => {
    applyTheme(value)
    try {
      if (value === 'system') localStorage.removeItem(THEME_KEY)
      else localStorage.setItem(THEME_KEY, value)
    } catch {
      // localStorage bisa diblokir (mode privat); tema tetap berlaku selama sesi.
    }
  },
  { immediate: true },
)

export function useTheme() {
  /** Tema yang benar-benar tampil sekarang: 'light' atau 'dark'. */
  const resolvedTheme = computed(() => {
    if (theme.value !== 'system') return theme.value
    return systemDark.value ? 'dark' : 'light'
  })

  function setTheme(value) {
    if (THEMES.includes(value)) theme.value = value
  }

  /** Urutan tombol: sistem -> terang -> gelap -> sistem. */
  function cycleTheme() {
    const next = (THEMES.indexOf(theme.value) + 1) % THEMES.length
    theme.value = THEMES[next]
  }

  return { theme, resolvedTheme, setTheme, cycleTheme }
}
