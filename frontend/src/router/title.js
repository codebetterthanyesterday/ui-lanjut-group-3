import { ref, shallowRef, watchEffect } from 'vue'
import { usePageContent } from '@/composables/usePageContent'
import { PAGES, getDefaults } from '@/content'

const GLOBAL_DEFAULTS = getDefaults('global')

/** Nama rute -> kunci konten halaman, mis. 'member-detail' -> 'member-detail'. */
const PAGE_BY_ROUTE = Object.fromEntries(
  PAGES.filter((page) => page.route).map((page) => [page.route, page.key]),
)

/**
 * Judul tab browser: "<judul halaman> · <nama situs>".
 * Nama situs dari konten Global, jadi berubah begitu CMS menerbitkan nama baru.
 */
export function formatTitle(pageTitle, siteName) {
  return pageTitle ? `${pageTitle} · ${siteName}` : siteName
}

/**
 * SEO satu halaman (E9-16).
 * - Judul: seo.title halaman bila diisi (dipakai apa adanya), selain itu
 *   "<judul rute> · <judul SEO Global atau nama situs>".
 * - Deskripsi: seo.description halaman, lalu deskripsi bawaan dari konten Global.
 */
export function resolveSeo({ routeTitle = '', page = null, global = GLOBAL_DEFAULTS } = {}) {
  // Judul SEO Global = akhiran semua judul tab; kosong -> nama situs.
  const siteName =
    global.seo?.title?.trim() || global.identity?.name || GLOBAL_DEFAULTS.identity.name
  const title = page?.seo?.title?.trim() || formatTitle(routeTitle, siteName)
  const description =
    page?.seo?.description?.trim() ||
    global.seo?.description?.trim() ||
    GLOBAL_DEFAULTS.seo.description
  return { title, description }
}

/** Pasang atau perbarui <meta name="description"> dan tag Open Graph untuk berbagi tautan. */
export function setMetaTags(doc, { title, description }) {
  const tags = [
    ['name', 'description', description],
    ['property', 'og:title', title],
    ['property', 'og:description', description],
  ]
  for (const [attr, name, value] of tags) {
    if (!doc.head) return
    let tag = doc.head.querySelector(`meta[${attr}="${name}"]`)
    if (!tag) {
      tag = doc.createElement('meta')
      tag.setAttribute(attr, name)
      doc.head.appendChild(tag)
    }
    tag.setAttribute('content', value)
  }
}

export function installDocumentTitle(router, doc = document) {
  const routeTitle = ref('')
  const globalContent = shallowRef(null)
  const pageContent = shallowRef(null)

  router.afterEach((to) => {
    routeTitle.value = to.meta.title ?? ''
    // Konten diminta hanya di halaman publik. Halaman admin (termasuk login) tidak
    // memanggil API konten; ia memakai nama yang sudah ada.
    if (to.path.startsWith('/admin')) {
      pageContent.value = null
      return
    }
    globalContent.value ??= usePageContent('global').content
    const key = PAGE_BY_ROUTE[to.name]
    // usePageContent berbagi cache dengan halamannya, jadi tidak ada permintaan ganda.
    pageContent.value = key ? usePageContent(key).content : null
  })

  watchEffect(() => {
    const { title, description } = resolveSeo({
      routeTitle: routeTitle.value,
      page: pageContent.value?.value ?? null,
      global: globalContent.value?.value ?? GLOBAL_DEFAULTS,
    })
    doc.title = title
    setMetaTags(doc, { title, description })
  })
}
