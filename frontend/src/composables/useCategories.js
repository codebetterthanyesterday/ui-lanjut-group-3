import { ref } from 'vue'
import { ApiError, apiFetch } from '@/composables/useApi'

/**
 * Kategori proyek di CMS (E10-07): daftar, tambah, ubah, hapus lewat /admin/categories.
 * Galat 422 disimpan per kolom di `fieldErrors` untuk ditampilkan di bawah isiannya.
 */
export function useCategories() {
  const categories = ref([])
  const loading = ref(false)
  const loaded = ref(false)
  const error = ref(null)
  const saving = ref(false)
  const fieldErrors = ref({})

  async function load() {
    loading.value = true
    error.value = null
    try {
      const payload = await apiFetch('/admin/categories')
      categories.value = payload?.data ?? []
      loaded.value = true
    } catch (err) {
      error.value = err
    } finally {
      loading.value = false
    }
  }

  async function save(id, body) {
    saving.value = true
    fieldErrors.value = {}
    try {
      const payload = await apiFetch(id ? `/admin/categories/${id}` : '/admin/categories', {
        method: id ? 'PATCH' : 'POST',
        body,
      })
      const saved = payload?.data
      if (saved) {
        const index = categories.value.findIndex((item) => item.id === saved.id)
        if (index >= 0) categories.value.splice(index, 1, saved)
        else categories.value.push(saved)
      }
      return { ok: true, category: saved }
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) fieldErrors.value = err.fieldErrors ?? {}
      return { ok: false, error: err }
    } finally {
      saving.value = false
    }
  }

  async function remove(id) {
    try {
      await apiFetch(`/admin/categories/${id}`, { method: 'DELETE' })
      categories.value = categories.value.filter((item) => item.id !== id)
      return { ok: true }
    } catch (err) {
      return { ok: false, error: err }
    }
  }

  return { categories, loading, loaded, error, saving, fieldErrors, load, save, remove }
}
