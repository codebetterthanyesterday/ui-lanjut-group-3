<script setup>
// Isian teks panjang; tinggi menyesuaikan perkiraan panjang teks.
import { computed } from 'vue'

const props = defineProps({
  field: { type: Object, required: true },
  id: { type: String, required: true },
  invalid: { type: Boolean, default: false },
  describedBy: { type: String, default: undefined },
})
const model = defineModel({ type: String, default: '' })
const rows = computed(() => (props.field.max > 240 ? 4 : 3))
</script>

<template>
  <textarea
    :id="id"
    v-model="model"
    class="inp"
    :rows="rows"
    :aria-invalid="invalid"
    :aria-describedby="describedBy"
  ></textarea>
</template>
