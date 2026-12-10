import { computed, ref, shallowRef } from 'vue'
import { ApiError, apiFetch } from '@/composables/useApi'
import { mergeContent, setPublishedContent } from '@/composables/usePageContent'
import { getDefaults, getPage } from '@/content'
import { clone, diffContent, isEqual } from '@/content/diff'

/**
 * State editor satu halaman di CMS (E9-11).
 * - `form` berisi semua isian: bawaan digabung dengan draf (atau versi terbit bila belum ada draf).
 * - `save()` hanya mengirim isian yang berbeda dari bawaan ke PUT /admin/pages/{key}.
 * - Galat 422 disimpan per jalur bertitik ("hero.lede") untuk ditampilkan di bawah isiannya.
 * - `publish()` menerbitkan draf (E9-12); perubahan yang belum disimpan ikut disimpan dulu.
 * - `discard()` membuang draf, form kembali ke versi terbit.
 * - `restore(id)` mengisi draf dari revisi lama (E9-15) dan mengembalikan draf sebelumnya,
 *   supaya `restoreDraft(previous)` bisa mengurungkannya.
 * - `schedule(iso)` menjadwalkan draf terbit otomatis (E9-21); perubahan belum disimpan ikut
 *   disimpan dulu. `cancelSchedule()` membatalkannya. `scheduledAt` = jadwal saat ini atau null.
 */
export function usePageEditor(key) {
  const page = getPage(key)
  const defaults = getDefaults(key)

  const record = shallowRef(null)
  const form = ref(clone(defaults))
  const saved = ref(clone(defaults))
  const loading = ref(false)
  const saving = ref(false)
  const publishing = ref(false)
  const discarding = ref(false)
  const restoring = ref(false)
  const scheduling = ref(false)
  const error = ref(null)
  const saveError = ref(null)
  const fieldErrors = ref({})

  const dirty = computed(() => !isEqual(form.value, saved.value))
  const hasDraft = computed(() => Boolean(record.value?.has_draft))
  const scheduledAt = computed(() => record.value?.scheduled_at ?? null)
  const busy = computed(
    () =>
      saving.value || publishing.value || discarding.value || restoring.value || scheduling.value,
  )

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

  async function publish() {
    if (dirty.value && !(await save())) return false
    publishing.value = true
    saveError.value = null
    try {
      const payload = await apiFetch(`/admin/pages/${key}/publish`, { method: 'POST' })
      fill(payload?.data)
      setPublishedContent(key, payload?.data?.published)
      return true
    } catch (err) {
      saveError.value = err
      return false
    } finally {
      publishing.value = false
    }
  }

  async function discard() {
    discarding.value = true
    saveError.value = null
    fieldErrors.value = {}
    try {
      await apiFetch(`/admin/pages/${key}/draft`, { method: 'DELETE' })
      // Membuang draf juga membatalkan jadwal terbitnya (sama seperti backend).
      fill({
        ...record.value,
        draft: null,
        has_draft: false,
        scheduled_at: null,
        scheduled_by: null,
      })
      return true
    } catch (err) {
      saveError.value = err
      return false
    } finally {
      discarding.value = false
    }
  }

  /** Jadwalkan draf terbit otomatis pada waktu ISO `publishAt` (E9-21). */
  async function schedule(publishAt) {
    if (dirty.value && !(await save())) return false
    scheduling.value = true
    saveError.value = null
    try {
      const payload = await apiFetch(`/admin/pages/${key}/schedule`, {
        method: 'POST',
        body: { publish_at: publishAt },
      })
      fill(payload?.data)
      return true
    } catch (err) {
      saveError.value = err
      return false
    } finally {
      scheduling.value = false
    }
  }

  /** Batalkan jadwal terbit; draf tetap ada. Isian yang belum disimpan tidak disentuh. */
  async function cancelSchedule() {
    scheduling.value = true
    saveError.value = null
    try {
      const payload = await apiFetch(`/admin/pages/${key}/schedule`, { method: 'DELETE' })
      record.value = payload?.data
      return true
    } catch (err) {
      saveError.value = err
      return false
    } finally {
      scheduling.value = false
    }
  }

  /** Pulihkan revisi ke draf. Hasil: { ok, previous } (previous = draf sebelum dipulihkan). */
  async function restore(revisionId) {
    restoring.value = true
    saveError.value = null
    fieldErrors.value = {}
    const previous = record.value?.draft ? clone(record.value.draft) : null
    try {
      const payload = await apiFetch(`/admin/pages/${key}/revisions/${revisionId}/restore`, {
        method: 'POST',
      })
      fill(payload?.data)
      return { ok: true, previous }
    } catch (err) {
      saveError.value = err
      return { ok: false, previous }
    } finally {
      restoring.value = false
    }
  }

  /** Urungkan pemulihan: kembalikan draf sebelumnya, atau buang draf bila dulu belum ada. */
  async function restoreDraft(previous) {
    restoring.value = true
    saveError.value = null
    try {
      if (previous === null) {
        await apiFetch(`/admin/pages/${key}/draft`, { method: 'DELETE' })
        fill({ ...record.value, draft: null, has_draft: false })
      } else {
        const payload = await apiFetch(`/admin/pages/${key}`, {
          method: 'PUT',
          body: { content: previous },
        })
        fill(payload?.data)
      }
      return true
    } catch (err) {
      saveError.value = err
      return false
    } finally {
      restoring.value = false
    }
  }

  return {
    page,
    defaults,
    record,
    form,
    loading,
    saving,
    publishing,
    discarding,
    restoring,
    scheduling,
    busy,
    error,
    saveError,
    fieldErrors,
    dirty,
    hasDraft,
    scheduledAt,
    load,
    save,
    publish,
    discard,
    restore,
    restoreDraft,
    schedule,
    cancelSchedule,
  }
}
