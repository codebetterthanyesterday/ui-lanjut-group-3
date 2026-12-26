import { computed, inject, onBeforeUnmount, provide, ref, watch } from 'vue'

const UPLOADS = Symbol('pending-uploads')

/**
 * Dipasang di editor: tahu bila ada isian gambar di dalamnya yang masih mengunggah, supaya
 * Simpan dan Terbitkan tidak mengirim isi tanpa gambar itu.
 */
export function providePendingUploads() {
  const count = ref(0)
  provide(UPLOADS, count)
  return { uploading: computed(() => count.value > 0) }
}

/** Dipanggil isian gambar dengan status unggahnya sendiri. */
export function reportUpload(uploading) {
  const count = inject(UPLOADS, null)
  if (!count) return
  let counted = false
  const set = (value) => {
    if (value === counted) return
    counted = value
    count.value += value ? 1 : -1
  }
  watch(uploading, set, { immediate: true })
  onBeforeUnmount(() => set(false))
}
