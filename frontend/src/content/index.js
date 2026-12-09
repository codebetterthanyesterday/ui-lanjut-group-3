// Satu sumber konten halaman pengunjung: halaman publik membaca `defaults`,
// editor CMS membangkitkan form dari `sections`. Urutan di sini = urutan di editor.
import about from './about'
import contact from './contact'
import global from './global'
import home from './home'
import memberDetail from './member-detail'
import notFound from './not-found'
import projectDetail from './project-detail'
import projects from './projects'
import team from './team'

export const PAGES = [
  global,
  home,
  about,
  team,
  memberDetail,
  projects,
  projectDetail,
  contact,
  notFound,
]

export const PAGE_KEYS = PAGES.map((page) => page.key)

const byKey = Object.fromEntries(PAGES.map((page) => [page.key, page]))

export function getPage(key) {
  const page = byKey[key]
  if (!page) throw new Error(`Halaman konten "${key}" tidak dikenal.`)
  return page
}

/** Nilai bawaan satu halaman. Dibekukan agar tidak berubah tanpa sengaja. */
export function getDefaults(key) {
  return getPage(key).defaults
}

for (const page of PAGES) deepFreeze(page)

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value)
    Object.values(value).forEach(deepFreeze)
  }
  return value
}
