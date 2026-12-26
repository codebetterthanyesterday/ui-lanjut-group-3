import { reactive, readonly } from 'vue'

/**
 * Alasan tombol nonaktif yang sedang ditampilkan (Modul 4). Hanya satu gelembung untuk seluruh
 * aplikasi, digambar ReasonBubble di App.vue. BaseButton yang memanggil show dan hide.
 */
const state = reactive({ text: '', anchor: null })

function show(anchor, text) {
  state.anchor = anchor
  state.text = text
}

/** Tanpa `anchor`: tutup apa pun yang tampil. Dengan `anchor`: hanya bila miliknya. */
function hide(anchor) {
  if (anchor && state.anchor !== anchor) return
  state.anchor = null
  state.text = ''
}

export function useReason() {
  return { reason: readonly(state), show, hide }
}
