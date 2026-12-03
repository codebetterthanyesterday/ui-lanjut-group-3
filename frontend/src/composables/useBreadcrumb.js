import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

// Label dinamis untuk remah terakhir, mis. judul proyek yang sedang diubah.
const dynamicLabel = ref('')

/** Dipanggil oleh halaman setelah datanya dimuat: setBreadcrumbLabel(project.title). */
export function setBreadcrumbLabel(label) {
  dynamicLabel.value = label ?? ''
}

export function resetBreadcrumbLabel() {
  dynamicLabel.value = ''
}

/**
 * Susun breadcrumb dari meta rute:
 *   meta.title  -> label halaman
 *   meta.parent -> nama rute induk (mis. editor proyek berinduk 'admin-projects')
 * Hasil: [{ label, to? }], item terakhir tanpa tautan.
 */
export function useBreadcrumb(rootLabel = 'Admin', rootName = 'admin-dashboard') {
  const route = useRoute()
  const router = useRouter()

  const items = computed(() => {
    const crumbs = [{ label: rootLabel, to: { name: rootName } }]
    const parentName = route.meta.parent
    if (parentName && parentName !== rootName) {
      const parent = router.getRoutes().find((r) => r.name === parentName)
      crumbs.push({ label: parent?.meta.title ?? parentName, to: { name: parentName } })
    }
    crumbs.push({ label: dynamicLabel.value || route.meta.title || '' })
    return crumbs
  })

  return { items }
}
