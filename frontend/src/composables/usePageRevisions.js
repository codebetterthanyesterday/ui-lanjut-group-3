import { ref } from 'vue'
import { apiFetch } from '@/composables/useApi'

/**
 * Daftar revisi (versi terbit) satu halaman, terbaru dulu, paling banyak 20 (E9-15).
 * GET /api/admin/pages/{key}/revisions -> [{ id, content, published_at, published_by }]
 */
export function usePageRevisions(key) {
  const revisions = ref([])
  const loading = ref(false)
  const loaded = ref(false)
  const error = ref(null)

  async function load() {
    loading.value = true
    error.value = null
    try {
      const payload = await apiFetch(`/admin/pages/${key}/revisions`)
      revisions.value = payload?.data ?? []
      loaded.value = true
    } catch (err) {
      error.value = err
    } finally {
      loading.value = false
    }
  }

  return { revisions, loading, loaded, error, load }
}
