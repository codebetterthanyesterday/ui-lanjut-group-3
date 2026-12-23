import { onBeforeUnmount, reactive, ref, watch } from 'vue'
import { apiFetch } from '@/composables/useApi'

/**
 * Daftar pustaka media bertahap dengan pencarian dan saringan di server.
 * Dipakai halaman Media dan pemilih media, di panel Admin maupun Anggota.
 *
 * @param {string} endpoint '/admin/media' atau '/member/media'
 * @param {object} initial  saringan awal, mis. { type: 'image' }
 */
export function useMediaLibrary(endpoint, initial = {}) {
  const filters = reactive({
    search: '',
    type: '',
    usage: '',
    alt: '',
    sort: '',
    trashed: '',
    ...initial,
  })
  const items = ref([])
  const total = ref(0)
  const hasMore = ref(false)
  const loading = ref(true)
  const loadingMore = ref(false)
  const error = ref(null)
  let page = 1
  let controller = null
  let timer = null

  async function request(nextPage) {
    controller?.abort()
    const current = (controller = new AbortController())
    const more = nextPage > 1
    loading.value = !more
    loadingMore.value = more
    error.value = null
    try {
      const result = await apiFetch(endpoint, {
        query: { ...filters, search: filters.search.trim(), page: nextPage },
        signal: current.signal,
      })
      const rows = result?.data ?? []
      // Berkas baru menggeser halaman, jadi baris yang sama bisa datang dua kali.
      const known = new Set(more ? items.value.map((item) => item.id) : [])
      items.value = more ? [...items.value, ...rows.filter((row) => !known.has(row.id))] : rows
      page = nextPage
      total.value = result?.meta?.total ?? items.value.length
      hasMore.value = nextPage < (result?.meta?.last_page ?? 1)
    } catch (err) {
      if (err?.name !== 'AbortError') error.value = err
    } finally {
      if (controller === current) {
        loading.value = false
        loadingMore.value = false
      }
    }
  }

  const load = () => request(1)
  const loadMore = () => hasMore.value && !loadingMore.value && request(page + 1)

  function patch(media) {
    items.value = items.value.map((item) => (item.id === media.id ? { ...item, ...media } : item))
  }

  function drop(ids) {
    const before = items.value.length
    items.value = items.value.filter((item) => !ids.includes(item.id))
    total.value -= before - items.value.length
  }

  // Ketikan ditunggu sebentar; saringan lain langsung.
  watch(
    () => ({ ...filters }),
    (next, previous) => {
      clearTimeout(timer)
      if (next.search !== previous.search) timer = setTimeout(load, 300)
      else load()
    },
  )
  onBeforeUnmount(() => {
    clearTimeout(timer)
    controller?.abort()
  })

  return {
    filters,
    items,
    total,
    hasMore,
    loading,
    loadingMore,
    error,
    load,
    loadMore,
    patch,
    drop,
  }
}
