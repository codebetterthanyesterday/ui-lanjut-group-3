<script setup>
// Satu paragraf dengan tombol Huruf tipis (E14-05), mis. manifesto. Nilainya tetap teks polos.
import RichTextEditor from '@/components/RichTextEditor.vue'

defineProps({
  field: { type: Object, required: true },
  id: { type: String, required: true },
  invalid: { type: Boolean, default: false },
  describedBy: { type: String, default: undefined },
})
const model = defineModel({ type: String, default: '' })
</script>

<template>
  <RichTextEditor
    :id="id"
    v-model="model"
    mode="thin"
    :invalid="invalid"
    :described-by="describedBy"
  />
</template>
