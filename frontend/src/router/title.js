import { ref, shallowRef, watchEffect } from 'vue'
import { usePageContent } from '@/composables/usePageContent'
import { PAGES, getDefaults } from '@/content'

const GLOBAL_DEFAULTS = getDefaults('global')

/** Gambar merek bawaan untuk berbagi tautan (E10-04), juga dipasang di index.html. */
export const DEFAULT_SHARE_IMAGE = {
  url: '/og-default.png',
  alt: "3's Studio: merancang, membangun, dan menguji produk digital",
  width: 1200,
  height: 630,
}

/** Gambar entitas rute aktif (sampul proyek / foto anggota), diisi halaman detail. */
const routeImage = shallowRef(null)

/**
 * Halaman detail memanggil ini saat datanya termuat, mis. setRouteImage(project.cover).
 * Direset otomatis setiap pindah rute, jadi gambar halaman lama tidak terbawa.
 */
export function setRouteImage(image) {
  routeImage.value = image?.url ? image : null
}

/** SEO entitas rute aktif (proyek), diisi halaman detail seperti gambar di atas. */
const routeSeo = shallowRef(null)

/**
 * Isi SEO dari entitas yang sedang dibuka, mis. setRouteSeo(project):
 * seo_title/seo_description bila diisi di editor, selain itu title/summary.
 * Direset otomatis setiap pindah rute.
 */
export function setRouteSeo(entity) {
  routeSeo.value = entity ?? null
}

const filled = (image) => Boolean(image?.url?.trim())

/** URL absolut untuk og:image (crawler tidak menebak origin). */
export function absoluteUrl(
  url,
  origin = typeof window === 'undefined' ? '' : window.location.origin,
) {
  if (!url) return ''
  if (/^https?:\/\//i.test(url)) return url
  return `${origin}${url.startsWith('/') ? '' : '/'}${url}`
}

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
 * - Judul: judul SEO entitas (proyek), lalu seo.title halaman (keduanya dipakai apa adanya),
 *   selain itu "<judul entitas atau rute> · <judul SEO Global atau nama situs>".
 * - Deskripsi: deskripsi SEO entitas -> seo.description halaman -> ringkasan entitas ->
 *   deskripsi bawaan dari konten Global.
 * - Gambar berbagi (E10-04): seo.image halaman -> gambar entitas (sampul proyek / foto
 *   anggota) -> seo.image Global -> gambar merek bawaan (og-default.png).
 */
export function resolveSeo({
  routeTitle = '',
  page = null,
  global = GLOBAL_DEFAULTS,
  entity = null,
  entityImage = null,
} = {}) {
  // Judul SEO Global = akhiran semua judul tab; kosong -> nama situs.
  const siteName =
    global.seo?.title?.trim() || global.identity?.name || GLOBAL_DEFAULTS.identity.name
  const title =
    entity?.seo_title?.trim() ||
    page?.seo?.title?.trim() ||
    formatTitle(entity?.title?.trim() || routeTitle, siteName)
  const description =
    entity?.seo_description?.trim() ||
    page?.seo?.description?.trim() ||
    entity?.summary?.trim() ||
    global.seo?.description?.trim() ||
    GLOBAL_DEFAULTS.seo.description
  const candidate = [page?.seo?.image, entityImage, global.seo?.image].find(filled)
  const image = candidate
    ? {
        url: candidate.url.trim(),
        alt: candidate.alt?.trim() || title,
        width: candidate.width ?? null,
        height: candidate.height ?? null,
      }
    : { ...DEFAULT_SHARE_IMAGE }
  return { title, description, image }
}

/**
 * Pasang atau perbarui <meta name="description">, Open Graph, dan Twitter Card.
 * Satu tag per nama: diperbarui di tempat, tidak menumpuk saat pindah rute. Tag yang
 * nilainya tidak diketahui (mis. ukuran gambar) dihapus supaya tidak tersisa dari rute lama.
 */
export function setMetaTags(doc, { title, description, image = null, url = '', type = 'website' }) {
  if (!doc.head) return
  const origin = doc.defaultView?.location?.origin ?? ''
  const imageUrl = image ? absoluteUrl(image.url, origin) : ''
  const tags = [
    ['name', 'description', description],
    ['property', 'og:title', title],
    ['property', 'og:description', description],
    ['property', 'og:type', type],
    ['property', 'og:url', url],
    ['property', 'og:image', imageUrl],
    ['property', 'og:image:alt', image?.alt],
    ['property', 'og:image:width', image?.width],
    ['property', 'og:image:height', image?.height],
    ['name', 'twitter:card', imageUrl ? 'summary_large_image' : 'summary'],
    ['name', 'twitter:title', title],
    ['name', 'twitter:description', description],
    ['name', 'twitter:image', imageUrl],
    ['name', 'twitter:image:alt', image?.alt],
  ]
  for (const [attr, name, value] of tags) {
    const found = doc.head.querySelectorAll(`meta[${attr}="${name}"]`)
    // Rapikan duplikat (mis. dari index.html + pemasangan lama).
    found.forEach((tag, i) => i > 0 && tag.remove())
    let tag = found[0]
    if (value === null || value === undefined || value === '') {
      tag?.remove()
      continue
    }
    if (!tag) {
      tag = doc.createElement('meta')
      tag.setAttribute(attr, name)
      doc.head.appendChild(tag)
    }
    tag.setAttribute('content', String(value))
  }
}

const OG_TYPES = { 'project-detail': 'article', 'member-detail': 'profile' }

export function installDocumentTitle(router, doc = document) {
  const routeTitle = ref('')
  const routeName = ref('')
  const routePath = ref('')
  const globalContent = shallowRef(null)
  const pageContent = shallowRef(null)

  router.afterEach((to, from) => {
    routeTitle.value = to.meta.title ?? ''
    routeName.value = to.name ?? ''
    routePath.value = to.path
    // Gambar dan SEO entitas milik halaman detail sebelumnya tidak boleh terbawa.
    if (to.path !== from?.path) {
      routeImage.value = null
      routeSeo.value = null
    }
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
    const { title, description, image } = resolveSeo({
      routeTitle: routeTitle.value,
      page: pageContent.value?.value ?? null,
      global: globalContent.value?.value ?? GLOBAL_DEFAULTS,
      entity: routeSeo.value,
      entityImage: routeImage.value,
    })
    doc.title = title
    const origin = doc.defaultView?.location?.origin ?? ''
    setMetaTags(doc, {
      title,
      description,
      image,
      url: routePath.value ? `${origin}${routePath.value}` : '',
      type: OG_TYPES[routeName.value] ?? 'website',
    })
  })
}
