<script setup>
import ImageUploader from '@/components/ImageUploader.vue'
import GalleryEditor from './GalleryEditor.vue'

const props = defineProps({
  modelValue: { type: Object, required: true },
  errorFor: { type: Function, required: true },
  endpoint: { type: String, default: '/admin/media' },
})

const emit = defineEmits(['update:modelValue'])

function updateCover(value) {
  emit('update:modelValue', { ...props.modelValue, coverMedia: value })
}

function updateGallery(value) {
  emit('update:modelValue', { ...props.modelValue, gallery: value })
}
</script>

<template>
  <div class="tab-grid">
    <ImageUploader
      :endpoint="endpoint"
      :model-value="modelValue.coverMedia"
      label="Gambar sampul proyek"
      :ratio="4 / 3"
      :error="errorFor('cover_media_id')"
      @update:model-value="updateCover"
    />
    <GalleryEditor
      :endpoint="endpoint"
      :model-value="modelValue.gallery"
      :error-for="errorFor"
      @update:model-value="updateGallery"
    />
  </div>
</template>

<style scoped>
.tab-grid {
  display: grid;
  gap: 18px;
  min-width: 0;
}
</style>
