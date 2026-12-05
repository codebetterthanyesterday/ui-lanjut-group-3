<script setup>
import { onMounted, reactive, ref } from 'vue'
import AppButton from '@/components/AppButton.vue'
import UiState from '@/components/UiState.vue'
import { useApi } from '@/composables/useApi'
import { useToast } from '@/composables/useToast'

const groups = [
  { key: 'hero', title: 'Beranda', fields: [{ key: 'lede', label: 'Pengantar hero', max: 400 }] },
  {
    key: 'about',
    title: 'Tentang',
    fields: [{ key: 'manifesto', label: 'Manifesto tim', max: 500 }],
  },
  {
    key: 'contact',
    title: 'Kontak',
    fields: [{ key: 'email', label: 'Email tim', type: 'email', max: 254 }],
  },
  {
    key: 'social',
    title: 'Media sosial',
    fields: [
      { key: 'github', label: 'GitHub', type: 'url', max: 500 },
      { key: 'instagram', label: 'Instagram', type: 'url', max: 500 },
      { key: 'linkedin', label: 'LinkedIn', type: 'url', max: 500 },
    ],
  },
]

const form = reactive({})
const saved = ref(null)
const reading = useApi()
const { put, loading: saving, error, fieldErrors } = useApi()
const { toast } = useToast()

function applySettings(settings) {
  saved.value = settings
  for (const { key, fields } of groups) {
    form[key] = Object.fromEntries(
      fields.map((field) => [field.key, settings[key]?.[field.key] ?? '']),
    )
  }
}

async function load() {
  const response = await reading.get('/site-settings')
  if (response?.data) applySettings(response.data)
}

async function submit() {
  if (saving.value || !saved.value) return
  const payload = { ...saved.value }

  for (const { key, fields } of groups) {
    payload[key] = Object.fromEntries(
      fields.map((field) => [field.key, form[key][field.key].trim() || null]),
    )
  }

  const response = await put('/admin/site-settings', payload)
  if (response?.data) {
    applySettings(response.data)
    toast('Pengaturan situs berhasil disimpan.')
  }
}

onMounted(load)
</script>

<template>
  <section class="page settings">
    <h1>Pengaturan situs</h1>
    <UiState
      :loading="reading.loading.value || (!saved && !reading.error.value)"
      :error="reading.error.value"
      :rows="3"
      error-title="Gagal memuat pengaturan situs"
      @retry="load"
    >
      <form novalidate @submit.prevent="submit">
        <p class="hint">
          Kosongkan isian untuk memakai konten bawaan atau menyembunyikan tautan media sosial.
        </p>
        <p v-if="error" class="save-error" role="alert">{{ error.message }}</p>

        <fieldset v-for="group in groups" :key="group.key" :disabled="saving">
          <legend>{{ group.title }}</legend>
          <div v-for="field in group.fields" :key="field.key" class="field">
            <label :for="group.key + '-' + field.key">{{ field.label }}</label>
            <input
              v-if="field.type"
              :id="group.key + '-' + field.key"
              v-model="form[group.key][field.key]"
              :type="field.type"
              :maxlength="field.max"
              :aria-invalid="Boolean(fieldErrors[group.key + '.' + field.key])"
              :aria-describedby="group.key + '-' + field.key + '-error'"
            />
            <textarea
              v-else
              :id="group.key + '-' + field.key"
              v-model="form[group.key][field.key]"
              :maxlength="field.max"
              rows="3"
              :aria-invalid="Boolean(fieldErrors[group.key + '.' + field.key])"
              :aria-describedby="group.key + '-' + field.key + '-error'"
            ></textarea>
            <small :id="group.key + '-' + field.key + '-error'" class="field-error">
              {{ fieldErrors[group.key + '.' + field.key] }}
            </small>
          </div>
        </fieldset>

        <AppButton type="submit" icon="check" :loading="saving">Simpan pengaturan</AppButton>
      </form>
    </UiState>
  </section>
</template>

<style scoped>
.settings {
  max-width: 46rem;
}

form,
fieldset,
.field {
  display: grid;
  gap: var(--space-3);
}

form {
  gap: var(--space-5);
  justify-items: start;
}

fieldset {
  width: 100%;
  min-width: 0;
  margin: 0;
  padding: var(--space-4);
  border: 1px solid var(--color-line-strong);
  border-radius: var(--radius-md);
}

legend,
label {
  font-weight: var(--weight-bold);
}

input,
textarea {
  width: 100%;
  padding: var(--space-3);
  border: 1px solid var(--color-line-strong);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  color: var(--color-ink);
  font: inherit;
}

textarea {
  resize: vertical;
}

.hint {
  color: var(--color-muted);
}

.save-error,
.field-error {
  color: var(--color-danger);
}

.field-error:empty {
  display: none;
}
</style>
