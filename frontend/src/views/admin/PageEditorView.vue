<script setup>
/**
 * Editor satu halaman pengunjung (E9-11, Modul 3 & 4).
 * Form tidak ditulis tangan: setiap seksi dan isian dibangkitkan dari skema
 * src/content/<halaman>.js lewat CmsField (<component :is>). Simpan draf hanya
 * mengirim isian yang berbeda dari bawaan; versi terbit tidak berubah (E9-12).
 */
import { computed, onMounted } from 'vue'
import AppButton from '@/components/AppButton.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import UiState from '@/components/UiState.vue'
import CmsField from '@/components/cms/CmsField.vue'
import FieldSearch from '@/components/cms/FieldSearch.vue'
import { setBreadcrumbLabel } from '@/composables/useBreadcrumb'
import { usePageEditor } from '@/composables/usePageEditor'
import { useToast } from '@/composables/useToast'

const props = defineProps({
  /** Kunci halaman dari URL /admin/pages/:key (nama `key` dicadangkan Vue). */
  pageKey: { type: String, required: true },
})

const editor = usePageEditor(props.pageKey)
const { page, defaults, record, form, loading, saving, error, fieldErrors, dirty } = editor
const { toast } = useToast()

const status = computed(() => {
  if (record.value?.has_draft) return 'draft'
  if (record.value?.published_at) return 'published'
  return 'default'
})

const errorCount = computed(() => Object.keys(fieldErrors.value).length)

async function save() {
  if (saving.value) return
  const ok = await editor.save()
  if (ok) toast('Draf disimpan. Pengunjung belum melihat perubahan ini.')
  else toast('Periksa kembali isian yang ditandai.', { bad: true })
}

onMounted(() => {
  setBreadcrumbLabel(page.label)
  editor.load()
})
</script>

<template>
  <section class="page editor">
    <header class="ahead">
      <div>
        <small>Tampilan situs</small>
        <h1>{{ page.label }}</h1>
        <p>{{ page.description }}</p>
      </div>
      <StatusBadge kind="page" :status="status" />
    </header>

    <UiState
      :loading="loading || (!record && !error)"
      :error="error"
      :rows="6"
      error-title="Gagal memuat konten halaman"
      @retry="editor.load"
    >
      <form novalidate @submit.prevent="save">
        <div class="bar">
          <FieldSearch :sections="page.sections" />
          <p v-if="errorCount" class="bad" role="alert">{{ errorCount }} isian perlu diperbaiki.</p>
          <p v-else-if="dirty" class="note">Ada perubahan yang belum disimpan.</p>
          <AppButton type="submit" icon="check" :loading="saving" :disabled="!dirty">
            Simpan draf
          </AppButton>
        </div>

        <fieldset
          v-for="(section, name) in page.sections"
          :key="name"
          class="section"
          :disabled="saving"
        >
          <legend>{{ section.label }}</legend>
          <p v-if="section.hint" class="hint">{{ section.hint }}</p>
          <CmsField
            v-for="(field, fieldName) in section.fields"
            :key="fieldName"
            v-model="form[name][fieldName]"
            :field="field"
            :path="`${name}.${fieldName}`"
            :default-value="defaults[name][fieldName]"
            :errors="fieldErrors"
          />
        </fieldset>
      </form>
    </UiState>
  </section>
</template>

<style scoped>
.editor {
  max-width: 52rem;
}

.ahead {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-4);
  padding-bottom: var(--space-4);
  border-bottom: 1.5px solid var(--color-ink);
  margin-bottom: var(--space-5);
}

.ahead small {
  font-weight: 700;
  color: var(--color-muted);
}

.ahead h1 {
  font-size: clamp(32px, 4.5vw, 56px);
  font-weight: var(--weight-black);
  letter-spacing: -0.05em;
  line-height: 0.92;
  margin-top: 6px;
}

.ahead p {
  color: var(--color-muted);
  margin-top: var(--space-2);
  font-weight: var(--weight-semibold);
}

form {
  display: grid;
  gap: var(--space-5);
}

.bar {
  position: sticky;
  top: 0;
  z-index: var(--z-header);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3) 0;
  background: var(--color-bg);
}

.bar > :first-child {
  flex: 1 1 16rem;
}

.bar p {
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
}

.note {
  color: var(--color-muted);
}

.bad {
  color: var(--color-danger);
}

.section {
  display: grid;
  gap: var(--space-4);
  min-width: 0;
  margin: 0;
  padding: var(--space-5);
  border: 1.5px solid var(--color-line-strong);
  border-radius: var(--radius-2xl);
  background: var(--color-surface);
}

legend {
  padding: 0 var(--space-2);
  font-size: var(--text-lg);
  font-weight: var(--weight-bold);
}

.hint {
  color: var(--color-muted);
  font-size: var(--text-sm);
}

@media (max-width: 640px) {
  .ahead {
    flex-direction: column;
    align-items: flex-start;
  }

  .section {
    padding: var(--space-4);
  }
}
</style>
