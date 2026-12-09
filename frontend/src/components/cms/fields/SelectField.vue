<script setup>
defineProps({
  field: { type: Object, required: true },
  id: { type: String, required: true },
  invalid: { type: Boolean, default: false },
  describedBy: { type: String, default: undefined },
})
const model = defineModel({ type: String, default: '' })
</script>

<template>
  <select
    :id="id"
    v-model="model"
    class="inp"
    :aria-invalid="invalid"
    :aria-describedby="describedBy"
  >
    <option v-for="option in field.options" :key="option.value" :value="option.value">
      {{ option.label }}
    </option>
  </select>
</template>
