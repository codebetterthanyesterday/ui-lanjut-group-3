import { computed, ref, watch } from 'vue'
import { useFeatures } from '@/composables/useFeatures'

/**
 * State mode presentasi (Modul 4: satu sumber data, watch ke localStorage).
 * Ditaruh di luar fungsi supaya sakelar di header, panel, dan penanda membaca nilai yang sama.
 *
 * available: fitur dinyalakan admin di Pengaturan, jadi sakelarnya terlihat.
 * active: panel sedang dipakai di perangkat ini.
 */
export const PRESENTATION_KEY = 'portofolio.presentation'

function readSaved() {
  try {
    return JSON.parse(localStorage.getItem(PRESENTATION_KEY)) ?? {}
  } catch {
    return {}
  }
}

/** Halaman di dalam iframe adalah pratinjau CMS; panel cukup ada di jendela utamanya. */
function isFramed() {
  try {
    return window.self !== window.top
  } catch {
    return true
  }
}

const saved = readSaved()
const framed = isFramed()
const { features } = useFeatures()

const switchedOn = ref(saved.active === true)
const tab = ref(saved.tab ?? 'panduan')
const step = ref(saved.step ?? 0)
const script = ref(saved.script ?? true)
const open = ref(true) // panel terbuka (false = tinggal bilah kecil)
const focusId = ref(null) // materi yang sedang ditunjuk
const openRubric = ref('modul')
const moduleFilter = ref('here')
const reloadKey = ref(0)

const available = computed(() => features.presentation && !framed)
const active = computed(() => available.value && switchedOn.value)

watch([switchedOn, tab, step, script], () => {
  try {
    localStorage.setItem(
      PRESENTATION_KEY,
      JSON.stringify({
        active: switchedOn.value,
        tab: tab.value,
        step: step.value,
        script: script.value,
      }),
    )
  } catch {
    // Penyimpanan diblokir: pilihan hanya berlaku selama halaman terbuka.
  }
})

// Fitur dimatikan admin: panel tidak langsung muncul lagi saat fiturnya dinyalakan kembali.
watch(
  () => features.presentation,
  (enabled) => {
    if (!enabled) switchedOn.value = false
  },
)

function toggle() {
  if (!available.value) return
  switchedOn.value = !switchedOn.value
  open.value = true
  focusId.value = null
}

export function usePresentation() {
  return {
    available,
    active,
    tab,
    step,
    script,
    open,
    focusId,
    openRubric,
    moduleFilter,
    reloadKey,
    toggle,
    /** Pasang ulang halaman supaya datanya diminta lagi ke API. */
    reload: () => reloadKey.value++,
  }
}
