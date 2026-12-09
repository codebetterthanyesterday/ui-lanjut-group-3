<script setup>
// Daftar teks pendek memakai ChipInput milik CMS anggota (tanpa tingkat penguasaan).
import ChipInput from '@/components/ChipInput.vue'

defineProps({
  field: { type: Object, required: true },
  id: { type: String, required: true },
})
const model = defineModel({ type: Array, default: () => [] })
</script>

<template>
  <div :id="id" class="tags-field">
    <ChipInput
      v-model="model"
      :with-level="false"
      :max-items="field.max"
      :placeholder="`Tambah ${field.label.toLowerCase()}`"
    />
  </div>
</template>
