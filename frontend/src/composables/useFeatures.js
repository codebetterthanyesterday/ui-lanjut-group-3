import { reactive, readonly, ref } from 'vue'
import { apiFetch } from '@/composables/useApi'

/**
 * Sakelar fitur aplikasi yang diatur admin di halaman Pengaturan (GET /features).
 * State singleton: halaman Pengaturan, header, dan panel membaca nilai yang sama (Modul 4).
 * Nilai terakhir disimpan di perangkat, jadi fitur tidak hilang saat server sedang mati.
 */
export const FEATURES_KEY = 'portofolio.features'
export const FEATURE_DEFAULTS = { presentation: false }

function readSaved() {
  try {
    return JSON.parse(localStorage.getItem(FEATURES_KEY)) ?? {}
  } catch {
    return {}
  }
}

const features = reactive({ ...FEATURE_DEFAULTS })
const loading = ref(false)
const error = ref(null)

/** Hanya fitur yang dikenal dan bernilai boolean yang dipakai. */
function apply(values) {
  for (const key of Object.keys(FEATURE_DEFAULTS)) {
    if (typeof values?.[key] === 'boolean') features[key] = values[key]
  }
}
apply(readSaved())

function accept(payload) {
  apply(payload?.data)
  try {
    localStorage.setItem(FEATURES_KEY, JSON.stringify(features))
  } catch {
    // Penyimpanan diblokir: nilai tetap berlaku selama halaman terbuka.
  }
}

export function useFeatures() {
  async function loadFeatures() {
    loading.value = true
    error.value = null
    try {
      accept(await apiFetch('/features'))
    } catch (err) {
      error.value = err
    } finally {
      loading.value = false
    }
  }

  /** Simpan satu sakelar. Galat dilempar supaya halaman Pengaturan bisa menampilkannya. */
  async function setFeature(key, enabled) {
    accept(
      await apiFetch('/admin/features', { method: 'PUT', body: { ...features, [key]: enabled } }),
    )
  }

  return { features: readonly(features), loading, error, loadFeatures, setFeature }
}
