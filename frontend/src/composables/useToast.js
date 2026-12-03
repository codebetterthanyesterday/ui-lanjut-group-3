import { ref } from 'vue'

/**
 * Notifikasi singkat (toast) yang bisa dipanggil dari halaman mana pun.
 * State singleton: semua komponen berbagi satu daftar, dirender oleh AppToast di App.vue.
 *
 *   const { toast } = useToast()
 *   toast('Proyek disimpan')
 *   toast('Gagal menyimpan', { bad: true })
 *   toast('Anggota dihapus', { action: { label: 'Urungkan', onClick: restore } })
 */
export const TOAST_DURATION = 2600
export const TOAST_ACTION_DURATION = 5000

const toasts = ref([])
let nextId = 1

function dismiss(id) {
  const index = toasts.value.findIndex((t) => t.id === id)
  if (index > -1) toasts.value.splice(index, 1)
}

function toast(text, { bad = false, action = null, duration } = {}) {
  const id = nextId++
  toasts.value.push({ id, text, bad, action })
  const ms = duration ?? (action ? TOAST_ACTION_DURATION : TOAST_DURATION)
  setTimeout(() => dismiss(id), ms)
  return id
}

/** Jalankan aksi toast (mis. Urungkan) lalu tutup toast-nya. */
function runAction(item) {
  item.action?.onClick?.()
  dismiss(item.id)
}

export function useToast() {
  return { toasts, toast, dismiss, runAction }
}
