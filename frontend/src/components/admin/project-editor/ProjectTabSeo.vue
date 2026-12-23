<script setup>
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
      label="Judul SEO"
      optional
      hint="Maksimal 150 karakter"
      :error="errorFor('seo_title')"
    >
      <input
        :id="id"
        :value="modelValue.seo_title"
        class="inp"
        type="text"
        placeholder="Judul yang tampil di hasil pencarian"
        :aria-invalid="invalid"
        :aria-describedby="describedBy"
        @input="patch('seo_title', $event.target.value)"
      />
    </FormField>

    <FormField
      v-slot="{ id, invalid, describedBy }"
      label="Deskripsi SEO"
      optional
      hint="Maksimal 320 karakter"
      :error="errorFor('seo_description')"
    >
      <textarea
        :id="id"
        :value="modelValue.seo_description"
        class="inp"
        rows="3"
        placeholder="Ringkasan singkat untuk meta description"
        :aria-invalid="invalid"
        :aria-describedby="describedBy"
        @input="patch('seo_description', $event.target.value)"
      />
    </FormField>

    <div class="seo-preview">
      <span class="seo-preview-label">Pratinjau hasil pencarian</span>
      <strong class="seo-title">{{
        modelValue.seo_title || modelValue.title || 'Judul proyek'
      }}</strong>
      <p class="seo-desc">
        {{
          modelValue.seo_description ||
          modelValue.summary ||
          'Deskripsi proyek akan tampil di sini.'
        }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.tab-grid {
  display: grid;
  gap: 18px;
  min-width: 0;
}

.seo-preview {
  display: grid;
  gap: 4px;
  padding: var(--space-4);
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-line);
  background: var(--color-surface);
}

.seo-preview-label {
  font-size: var(--text-xs);
  color: var(--color-muted);
}

.seo-title {
  font-size: var(--text-lg);
}

.seo-desc {
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-sm);
}
</style>
