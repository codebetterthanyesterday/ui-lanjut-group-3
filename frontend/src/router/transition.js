/**
 * Perpindahan antarhalaman (Modul 1: Vue Router, Modul 5: user flow).
 *
 * - pageDirection(): arah tirai. 'fwd' saat masuk lebih dalam (Tim -> profil),
 *   'back' saat kembali, dihitung dari meta.depth lalu urutan tab (meta.tab).
 * - wipeFor(): judul dan warna tirai untuk rute tujuan (meta.wipe).
 * - scrollBehavior(): scroll baru dipindah setelah halaman lama selesai keluar,
 *   ke atas / posisi tersimpan (tombol Back) / anchor (#id).
 */

const TONES = {
  blue: 'var(--color-accent-blue)',
  sage: 'var(--color-accent-sage)',
  lime: 'var(--color-accent-lime)',
}

// Judul & warna halaman detail. Data anggota/proyek datang dari API, jadi petunjuknya
// dicatat saat data dimuat (lihat useMembers/useProjects) agar tirai bisa memakai
// nama depan anggota atau judul proyek beserta warna pitanya.
const hints = {
  'member-detail': new Map(),
  'project-detail': new Map(),
}

function remember(routeName, items, titleOf) {
  for (const item of [].concat(items ?? [])) {
    if (item?.slug) hints[routeName].set(item.slug, { title: titleOf(item), tone: item.tone })
  }
}

export function rememberMembers(members) {
  remember('member-detail', members, (m) => String(m.name ?? '').split(' ')[0])
}

export function rememberProjects(projects) {
  remember('project-detail', projects, (p) => p.title ?? '')
}

export function forgetPageHints() {
  Object.values(hints).forEach((map) => map.clear())
}

export function pageDirection(to, from) {
  const a = from?.meta ?? {}
  const b = to?.meta ?? {}
  const depthA = a.depth ?? 0
  const depthB = b.depth ?? 0
  if (depthA !== depthB) return depthB > depthA ? 'fwd' : 'back'
  if (a.tab != null && b.tab != null && a.tab !== b.tab) return b.tab > a.tab ? 'fwd' : 'back'
  return 'fwd'
}

/** null bila rute tujuan tidak memakai tirai (mis. halaman admin). */
export function wipeFor(to) {
  const wipe = to?.meta?.wipe
  if (!wipe) return null
  const hint = hints[to.name]?.get(to.params?.slug)
  return {
    title: hint?.title || wipe.title || to.meta.title || '',
    color: TONES[hint?.tone] ?? TONES[wipe.tone] ?? TONES.lime,
  }
}

// ---------- scroll menunggu transisi keluar ----------

// Batas tunggu bila event "after-leave" tidak datang (mis. animasi dimatikan).
export const LEAVE_TIMEOUT = 600

let releaseScroll = null

/** Promise yang selesai saat halaman lama selesai keluar (atau batas waktu habis). */
export function waitForPageLeave(timeout = LEAVE_TIMEOUT) {
  releaseScroll?.()
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer)
      if (releaseScroll === done) releaseScroll = null
      resolve()
    }
    const timer = setTimeout(done, timeout)
    releaseScroll = done
  })
}

/** Dipanggil layout dari <Transition @after-leave>. */
export function pageLeft() {
  releaseScroll?.()
}

function layoutOf(route) {
  return route.matched[0]?.components?.default
}

export function scrollBehavior(to, from, savedPosition) {
  const target = savedPosition ?? (to.hash ? { el: to.hash, behavior: 'smooth' } : { top: 0 })

  // Path sama (hanya hash/query berubah): halaman tidak berganti, tidak ada transisi.
  if (to.path === from.path) return savedPosition ?? (to.hash ? target : false)

  // Muat pertama atau ganti layout (publik <-> admin): tidak ada transisi di dalam layout.
  const sameLayout = from.matched.length > 0 && layoutOf(to) === layoutOf(from)
  if (!sameLayout) return target

  return waitForPageLeave().then(() => target)
}
