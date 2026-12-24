<script setup>
/** Cadangan bila berkas editor gagal dimuat: Markdown tetap bisa diubah. */
import { editorProps } from './props'

defineProps(editorProps)
defineEmits(['update:modelValue'])
</script>

<template>
  <textarea
    :id="id"
    class="inp"
    rows="8"
    :value="modelValue"
    :placeholder="placeholder"
    :disabled="disabled"
    :aria-label="label || undefined"
    :aria-invalid="invalid"
    :aria-describedby="describedBy"
    @input="$emit('update:modelValue', $event.target.value)"
  ></textarea>
</template>
