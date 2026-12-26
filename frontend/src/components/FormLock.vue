<script setup>
/**
 * Mengunci semua isian di dalamnya selama form dikirim (Modul 4). Input, select, dan tombol
 * terkunci lewat <fieldset disabled>; editor teks membaca `useFormLock` karena area tulisnya
 * bukan input. Fokus dikembalikan setelah terbuka lagi, mis. saat penyimpanan gagal.
 */
import { computed, nextTick, ref, watch } from 'vue'
import { provideFormLock } from '@/composables/useFormLock'

const props = defineProps({ locked: { type: Boolean, default: false } })

const root = ref(null)
let previous = null

provideFormLock(computed(() => props.locked))

watch(
  () => props.locked,
  (locked) => {
    if (locked) {
      const active = document.activeElement
      previous = root.value?.contains(active) ? active : null
    }
  },
  { flush: 'pre' },
)
watch(
  () => props.locked,
  async (locked) => {
    if (locked || !previous) return
    await nextTick()
    const idle = !document.activeElement || document.activeElement === document.body
    if (idle && previous.isConnected) previous.focus({ preventScroll: true })
    previous = null
  },
  { flush: 'post' },
)
</script>

<template>
  <fieldset ref="root" class="form-lock" :disabled="locked" :aria-busy="locked || undefined">
    <slot />
  </fieldset>
</template>

<style>
/* Tidak mengubah tata letak form yang dibungkusnya. */
.form-lock {
  display: contents;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
</style>
