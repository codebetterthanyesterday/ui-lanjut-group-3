<script setup>
/**
 * Satu isian editor CMS yang dibangkitkan dari skema (E9-11, Modul 3).
 * Komponen isian dipilih dari jenisnya lewat <component :is>, lalu dibungkus FormField
 * (label, petunjuk, galat 422). Utilitas: penghitung karakter dan Kembalikan ke bawaan.
 */
import { computed } from 'vue'
import FormField from '@/components/FormField.vue'
import { clone, isEqual } from '@/content/diff'
import { FIELD_COMPONENTS, TEXT_TYPES } from './fields'
import { fieldId } from './fieldId'

const props = defineProps({
  field: { type: Object, required: true },
  /** Jalur bertitik, sama dengan kunci galat 422 dari Laravel, mis. "hero.lede". */
  path: { type: String, required: true },
  /** Nilai bawaan; undefined = isian di dalam item daftar (tanpa tombol kembalikan). */
  defaultValue: { type: null, default: undefined },
  errors: { type: Object, default: () => ({}) },
})
const model = defineModel({ type: null })

const id = computed(() => fieldId(props.path))
const component = computed(() => FIELD_COMPONENTS[props.field.type])
const nested = computed(() => props.field.type === 'list')

// Galat milik isian ini; untuk daftar tag/anggota/menu, galat item pertama ikut ditampilkan.
const error = computed(() => {
  if (props.errors[props.path]) return props.errors[props.path]
  if (nested.value) return ''
  const child = Object.keys(props.errors).find((key) => key.startsWith(`${props.path}.`))
  return child ? props.errors[child] : ''
})

const length = computed(() =>
  TEXT_TYPES.includes(props.field.type) ? String(model.value ?? '').length : null,
)
const over = computed(() => length.value !== null && length.value > props.field.max)

const canReset = computed(
  () => props.defaultValue !== undefined && !isEqual(model.value, props.defaultValue),
)

function reset() {
  model.value = clone(props.defaultValue)
}
</script>

<template>
  <div class="cms-field" :data-path="path">
    <FormField
      :label="field.label"
      :for-id="id"
      :error="error"
      :hint="field.hint"
      :required="field.required"
    >
      <template #default="{ id: inputId, invalid, describedBy }">
        <component
          :is="component"
          :id="inputId"
          v-model="model"
          :field="field"
          :invalid="invalid"
          :described-by="describedBy"
          v-bind="nested ? { path, errors } : {}"
        />
      </template>
    </FormField>

    <div v-if="length !== null || canReset" class="tools">
      <span v-if="length !== null" class="count" :class="{ over }" aria-live="polite">
        {{ length }} / {{ field.max }}
      </span>
      <button v-if="canReset" type="button" class="reset" @click="reset">
        Kembalikan ke bawaan
      </button>
    </div>
  </div>
</template>

<style scoped>
.cms-field {
  display: grid;
  gap: 6px;
}

.tools {
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
  color: var(--color-muted);
}

.count.over {
  color: var(--color-danger);
}

.reset {
  margin-left: auto;
  background: none;
  border: 0;
  padding: 0;
  color: var(--color-ink);
  text-decoration: underline;
  font: inherit;
  cursor: pointer;
}
</style>
