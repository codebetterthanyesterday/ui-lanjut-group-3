<script setup>
defineProps({
  field: { type: Object, required: true },
  id: { type: String, required: true },
  invalid: { type: Boolean, default: false },
  describedBy: { type: String, default: undefined },
})
const model = defineModel({ type: Number, default: null })

function onInput(event) {
  const value = event.target.value
  model.value = value === '' ? null : Number(value)
}
</script>

<template>
  <input
    :id="id"
    :value="model ?? ''"
    class="inp"
    type="number"
    inputmode="numeric"
    :min="field.min"
    :max="field.max"
    :aria-invalid="invalid"
    :aria-describedby="describedBy"
    @input="onInput"
  />
</template>
