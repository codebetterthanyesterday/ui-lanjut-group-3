<script setup>
// Isian teks satu baris. Dipakai untuk jenis text, email, dan url.
defineProps({
  field: { type: Object, required: true },
  id: { type: String, required: true },
  invalid: { type: Boolean, default: false },
  describedBy: { type: String, default: undefined },
})
const model = defineModel({ type: String, default: '' })
</script>

<template>
  <input
    :id="id"
    v-model="model"
    class="inp"
    :type="field.type === 'text' ? 'text' : field.type"
    :aria-invalid="invalid"
    :aria-describedby="describedBy"
    :placeholder="field.placeholder"
  />
</template>
