import { ref, shallowRef, watchEffect } from 'vue'
import { usePageContent } from '@/composables/usePageContent'
import { getDefaults } from '@/content'

const DEFAULT_NAME = getDefaults('global').identity.name

/**
 * Judul tab browser: "<judul halaman> · <nama situs>".
 * Nama situs dari konten Global, jadi berubah begitu CMS menerbitkan nama baru.
 */
export function formatTitle(pageTitle, siteName) {
  return pageTitle ? `${pageTitle} · ${siteName}` : siteName
}

export function installDocumentTitle(router, doc = document) {
  const pageTitle = ref('')
  const globalContent = shallowRef(null)

  router.afterEach((to) => {
    // Konten Global diminta saat halaman publik pertama dibuka. Halaman admin
    // (termasuk login) tidak memanggil API konten; ia memakai nama yang sudah ada.
    if (!to.path.startsWith('/admin')) globalContent.value ??= usePageContent('global').content
    pageTitle.value = to.meta.title ?? ''
  })

  watchEffect(() => {
    const siteName = globalContent.value?.value.identity.name ?? DEFAULT_NAME
    doc.title = formatTitle(pageTitle.value, siteName)
  })
}
