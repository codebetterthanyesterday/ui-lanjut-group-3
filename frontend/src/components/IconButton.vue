<script setup>
/**
 * Tombol ikon bulat (Modul 3). Aturan nonaktif dan alasannya sama dengan BaseButton; saat
 * loading, spinner menggantikan ikon tanpa mengubah ukuran tombol.
 */
import AppIcon from '@/components/AppIcon.vue'
import BaseButton from '@/components/BaseButton.vue'

defineProps({
  icon: { type: String, required: true },
  /** Nama aksesibel, wajib karena tombolnya tidak punya teks. */
  label: { type: String, required: true },
  size: { type: Number, default: 18 },
  loading: { type: Boolean, default: false },
})
</script>

<template>
  <BaseButton class="iconbtn" :aria-label="label" :loading="loading">
    <span v-if="loading" class="spinner" aria-hidden="true"></span>
    <AppIcon v-else :name="icon" :size="size" />
  </BaseButton>
</template>
