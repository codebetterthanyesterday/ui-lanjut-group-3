<script setup>
import ChipInput from '@/components/ChipInput.vue'
import FormField from '@/components/FormField.vue'

const props = defineProps({
  modelValue: { type: Object, required: true },
  errorFor: { type: Function, required: true },
})

const emit = defineEmits(['update:modelValue'])

function patch(key, value) {
  emit('update:modelValue', { ...props.modelValue, [key]: value })
}
</script>

<template>
  <div class="tab-grid">
    <FormField
      v-slot="{ id, invalid, describedBy }"
      label="Cerita proyek (Markdown)"
      optional
      :error="errorFor('body')"
    >
      <textarea
        :id="id"
        :value="modelValue.body"
        class="inp"
        rows="8"
        placeholder="Ceritakan latar belakang, tantangan, dan solusi proyek ini..."
        :aria-invalid="invalid"
        :aria-describedby="describedBy"
        @input="patch('body', $event.target.value)"
      />
    </FormField>

    <FormField label="Poin sorotan (Highlights)" optional :error="errorFor('highlights')">
      <ChipInput
        :model-value="modelValue.highlights"
        placeholder="Tambah poin sorotan lalu tekan Enter"
        :max="20"
        @update:model-value="patch('highlights', $event)"
      />
    </FormField>

    <FormField label="Teknologi (Stack)" optional :error="errorFor('stack')">
      <ChipInput
        :model-value="modelValue.stack"
        placeholder="Contoh: Vue 3, Laravel, SQLite"
        :max="20"
        @update:model-value="patch('stack', $event)"
      />
    </FormField>
  </div>
</template>

<style scoped>
.tab-grid {
  display: grid;
  gap: var(--space-4);
}
</style>
