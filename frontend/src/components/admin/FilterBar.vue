<script setup>
import { computed } from 'vue'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'

/**
 * Bilah cari & filter serbaguna untuk CMS dengan pola v-model (Modul 3).
 * modelValue berupa objek { [searchKey]: string, [field.key]: string }.
 */
const props = defineProps({
  modelValue: { type: Object, default: () => ({}) },
  fields: { type: Array, default: () => [] },
  searchable: { type: Boolean, default: true },
  searchKey: { type: String, default: 'search' },
  searchPlaceholder: { type: String, default: 'Cari...' },
})

const emit = defineEmits(['update:modelValue', 'reset'])

const searchValue = computed(() => String(props.modelValue?.[props.searchKey] ?? ''))

const hasActiveFilters = computed(() => {
  if (props.searchable && searchValue.value.trim() !== '') return true
  return props.fields.some((field) => {
    const fallback = field.defaultValue ?? field.options?.[0]?.value ?? ''
    const current = props.modelValue?.[field.key] ?? fallback
    return current !== fallback
  })
})

function updateField(key, value) {
  emit('update:modelValue', { ...props.modelValue, [key]: value })
}

function handleReset() {
  const next = { ...props.modelValue }
  if (props.searchable) next[props.searchKey] = ''
  for (const field of props.fields) {
    next[field.key] = field.defaultValue ?? field.options?.[0]?.value ?? ''
  }
  emit('update:modelValue', next)
  emit('reset')
}
</script>

<template>
  <div class="filter-bar">
    <label v-if="searchable" class="search-field">
      <span class="sr-only">{{ searchPlaceholder }}</span>
      <AppIcon name="search" :size="18" />
      <input
        type="search"
        :value="searchValue"
        :placeholder="searchPlaceholder"
        :aria-label="searchPlaceholder"
        @input="updateField(searchKey, $event.target.value)"
      />
      <button
        v-if="searchValue"
        type="button"
        class="clear-btn"
        aria-label="Hapus pencarian"
        @click="updateField(searchKey, '')"
      >
        <AppIcon name="x" :size="16" />
      </button>
    </label>

    <div v-if="fields.length" class="selects">
      <label v-for="field in fields" :key="field.key" class="select-field">
        <span class="sr-only">{{ field.label }}</span>
        <select
          :aria-label="field.label"
          :value="modelValue?.[field.key] ?? field.defaultValue ?? field.options?.[0]?.value ?? ''"
          @change="updateField(field.key, $event.target.value)"
        >
          <option v-for="opt in field.options" :key="opt.value" :value="opt.value">
            {{ opt.label }}
          </option>
        </select>
      </label>
    </div>

    <AppButton v-if="hasActiveFilters" variant="soft" size="sm" icon="x" @click="handleReset">
      Reset
    </AppButton>

    <div v-if="$slots.actions" class="bar-actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<style scoped>
.filter-bar {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  align-items: center;
  margin-bottom: var(--space-5);
}

.search-field {
  flex: 1 1 240px;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: var(--space-2);
  height: 44px;
  padding: 0 var(--space-3);
  border: 1.5px solid var(--color-line-strong);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-muted);
  transition: border-color var(--duration-fast);
}

.search-field:focus-within {
  border-color: var(--color-ink);
  color: var(--color-ink);
}

.search-field input {
  flex: 1;
  min-width: 0;
  border: 0;
  background: transparent;
  color: var(--color-ink);
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
  outline: none;
}

.search-field input::placeholder {
  color: var(--color-muted);
  font-weight: var(--weight-regular);
}

.search-field input::-webkit-search-cancel-button {
  display: none;
}

.clear-btn {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--color-muted);
  cursor: pointer;
}

.clear-btn:hover {
  background: var(--color-surface-2);
  color: var(--color-ink);
}

.selects {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.select-field select {
  height: 44px;
  padding: 0 var(--space-4) 0 var(--space-3);
  border: 1.5px solid var(--color-line-strong);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-ink);
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
  cursor: pointer;
}

.select-field select:focus {
  outline: none;
  border-color: var(--color-ink);
}

.bar-actions {
  margin-left: auto;
  display: flex;
  gap: var(--space-2);
}
</style>
