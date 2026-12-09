<script setup>
import ImageUploader from '@/components/ImageUploader.vue'

const props = defineProps({
  modelValue: { type: Object, required: true },
  errorFor: { type: Function, required: true },
})

const emit = defineEmits(['update:modelValue'])

function updateCover(value) {
  emit('update:modelValue', { ...props.modelValue, coverMedia: value })
}
</script>

<template>
  <div class="tab-grid">
    <ImageUploader
      :model-value="modelValue.coverMedia"
      label="Gambar sampul proyek"
      :error="errorFor('cover_media_id')"
      @update:model-value="updateCover"
    />
  </div>
</template>

<style scoped>
.tab-grid {
  display: grid;
  gap: var(--space-4);
}
</style>
