<script setup>
import ChipInput from '@/components/ChipInput.vue'
import FormField from '@/components/FormField.vue'
import RichTextEditor from '@/components/RichTextEditor.vue'

const OUTLINE = ['Latar belakang', 'Tantangan', 'Solusi', 'Hasil']

const props = defineProps({
  modelValue: { type: Object, required: true },
  errorFor: { type: Function, required: true },
  /** Panel anggota: cerita wajib sebelum proyek diajukan. */
  personal: { type: Boolean, default: false },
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
      label="Cerita proyek"
      :optional="!personal"
      :error="errorFor('body')"
    >
      <RichTextEditor
        :id="id"
        :model-value="modelValue.body"
        placeholder="Ceritakan latar belakang, tantangan, dan solusi proyek ini..."
        :max-length="20000"
        :outline="OUTLINE"
        :invalid="invalid"
        :described-by="describedBy"
        @update:model-value="patch('body', $event)"
      />
    </FormField>

    <FormField label="Poin sorotan (Highlights)" optional :error="errorFor('highlights')">
      <ChipInput
        :model-value="modelValue.highlights"
        placeholder="Tambah poin sorotan lalu tekan Enter"
        add-label="Poin sorotan baru"
        :max-length="255"
        :with-level="false"
        :max-items="20"
        @update:model-value="patch('highlights', $event)"
      />
    </FormField>

    <FormField label="Teknologi (Stack)" optional :error="errorFor('stack')">
      <ChipInput
        :model-value="modelValue.stack"
        placeholder="Contoh: Vue 3"
        add-label="Teknologi baru"
        :with-level="false"
        :max-items="20"
        @update:model-value="patch('stack', $event)"
      />
    </FormField>
  </div>
</template>

<style scoped>
.tab-grid {
  display: grid;
  gap: 18px;
  min-width: 0;
}
</style>
