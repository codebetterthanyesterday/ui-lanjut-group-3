import { computed, ref, shallowRef } from 'vue'
import { ApiError, apiFetch } from '@/composables/useApi'
import { mergeContent } from '@/composables/usePageContent'
import { getDefaults, getPage } from '@/content'
import { clone, diffContent, isEqual } from '@/content/diff'

/**
 * State editor satu halaman di CMS (E9-11).
 * - `form` berisi semua isian: bawaan digabung dengan draf (atau versi terbit bila belum ada draf).
 * - `save()` hanya mengirim isian yang berbeda dari bawaan ke PUT /admin/pages/{key}.
 * - Galat 422 disimpan per jalur bertitik ("hero.lede") untuk ditampilkan di bawah isiannya.
 */
export function usePageEditor(key) {
  const page = getPage(key)
  const defaults = getDefaults(key)

  const record = shallowRef(null)
  const form = ref(clone(defaults))
  const saved = ref(clone(defaults))
  const loading = ref(false)
  const saving = ref(false)
  const error = ref(null)
  const saveError = ref(null)
  const fieldErrors = ref({})

  const dirty = computed(() => !isEqual(form.value, saved.value))

  function fill(data) {
    record.value = data
    const content = mergeContent(defaults, data?.draft ?? data?.published ?? {})
    form.value = clone(content)
    saved.value = clone(content)
  }

  async function load() {
    loading.value = true
    error.value = null
    try {
      const payload = await apiFetch(`/admin/pages/${key}`)
      fill(payload?.data)
    } catch (err) {
      error.value = err
    } finally {
      loading.value = false
    }
  }

  async function save() {
    saving.value = true
    saveError.value = null
    fieldErrors.value = {}
    try {
      const content = diffContent(defaults, form.value) ?? {}
      const payload = await apiFetch(`/admin/pages/${key}`, { method: 'PUT', body: { content } })
      fill(payload?.data)
      return true
    } catch (err) {
      saveError.value = err
      if (err instanceof ApiError && err.status === 422) fieldErrors.value = err.fieldErrors
      return false
    } finally {
      saving.value = false
    }
  }

  return {
    page,
    defaults,
    record,
    form,
    loading,
    saving,
    error,
    saveError,
    fieldErrors,
    dirty,
    load,
    save,
  }
}
