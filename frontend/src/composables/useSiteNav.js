import { computed } from 'vue'
import { usePageContent } from '@/composables/usePageContent'
import { getDefaults } from '@/content'

// Navigasi publik dari konten Global (E9-06).
// CMS hanya mengatur label, urutan, dan tampil/sembunyi. Rute, ikon, dan rute turunan
// yang membuat menu aktif tetap di kode, jadi CMS tidak bisa membuat tautan rusak.

const ROUTES = {
  home: { icon: 'home', match: ['home', 'about', 'not-found'] },
  about: { icon: 'info', match: ['about'] },
  team: { icon: 'users', match: ['team', 'member-detail'] },
  projects: { icon: 'grid', match: ['projects', 'project-detail'] },
  contact: { icon: 'send', match: ['contact'] },
}

// Label kosong dari CMS jatuh kembali ke label bawaan rute itu.
const DEFAULT_LABELS = Object.fromEntries(
  [...getDefaults('global').nav.dock, ...getDefaults('global').nav.header].map((item) => [
    item.route,
    item.label,
  ]),
)

const labelOf = (item) => item.label?.trim() || DEFAULT_LABELS[item.route]

function toItems(list) {
  return list
    .filter((item) => ROUTES[item.route] && item.visible !== false)
    .map((item) => ({ ...ROUTES[item.route], name: item.route, label: labelOf(item) }))
}

export function useSiteNav() {
  const { content } = usePageContent('global')

  /** Label menu per rute, termasuk yang disembunyikan (dipakai footer). */
  const labels = computed(() => ({
    ...DEFAULT_LABELS,
    ...Object.fromEntries(
      [...content.value.nav.dock, ...content.value.nav.header].map((item) => [
        item.route,
        labelOf(item),
      ]),
    ),
  }))

  return {
    global: content,
    header: computed(() => toItems(content.value.nav.header)),
    dock: computed(() => toItems(content.value.nav.dock)),
    labels,
  }
}
