<script setup>
import { computed, ref, useId } from 'vue'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'

/**
 * Bilah cari & filter serbaguna untuk CMS dengan pola v-model (Modul 3).
 * Slot `tabs` untuk saringan utama; saringan lain (fields) di balik tombol Filter.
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

const activeCount = computed(
  () =>
    props.fields.filter((field) => {
      const fallback = field.defaultValue ?? field.options?.[0]?.value ?? ''
      return (props.modelValue?.[field.key] ?? fallback) !== fallback
    }).length,
)

// Saringan tambahan tersembunyi sampai dibutuhkan; terbuka sendiri bila ada yang aktif.
const filterId = `filter-${useId()}`
const showFields = ref(activeCount.value > 0)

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
    <div class="bar">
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
          class="iconbtn clear-btn"
          aria-label="Hapus pencarian"
          @click="updateField(searchKey, '')"
        >
          <AppIcon name="x" :size="16" />
        </button>
      </label>

      <div v-if="$slots.tabs" class="bar-tabs"><slot name="tabs" /></div>

      <button
        v-if="fields.length"
        type="button"
        class="iconbtn filter-toggle"
        :class="{ on: activeCount }"
        :aria-label="activeCount ? `Filter, ${activeCount} aktif` : 'Filter'"
        title="Filter"
        :aria-expanded="showFields"
        :aria-controls="filterId"
        @click="showFields = !showFields"
      >
        <AppIcon name="sliders" />
      </button>
    </div>

    <div v-if="fields.length" v-show="showFields" :id="filterId" class="selects">
      <label v-for="field in fields" :key="field.key" class="select-field">
        <span>{{ field.short ?? field.label }}</span>
        <select
          class="inp"
          :aria-label="field.label"
          :value="modelValue?.[field.key] ?? field.defaultValue ?? field.options?.[0]?.value ?? ''"
          @change="updateField(field.key, $event.target.value)"
        >
          <option v-for="opt in field.options" :key="opt.value" :value="opt.value">
            {{ opt.label }}
          </option>
        </select>
      </label>
      <AppButton v-if="hasActiveFilters" variant="ghost" size="sm" icon="x" @click="handleReset">
        Reset
      </AppButton>
    </div>
  </div>
</template>

<style scoped>
.filter-bar {
  border-bottom: 1px solid var(--color-line);
}

.bar {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: 12px 14px;
}

.search-field {
  flex: 1 1 240px;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  height: 42px;
  padding: 0 4px 0 10px;
  border-radius: var(--radius-md);
  color: var(--color-muted);
}

.search-field:focus-within {
  box-shadow: 0 0 0 2px var(--color-ink);
}

.search-field input {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--color-ink);
  text-overflow: ellipsis;
}

.search-field input::placeholder {
  color: var(--color-muted);
}

.search-field input::-webkit-search-cancel-button {
  display: none;
}

.bar-tabs {
  min-width: 0;
}

.filter-toggle.on {
  color: var(--color-ink);
  box-shadow: inset 0 0 0 1.5px var(--color-ink);
}

.selects {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  padding: 14px 22px;
  border-top: 1px solid var(--color-line);
}

.select-field {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--color-muted);
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
}

.select-field select {
  width: auto;
}

@media (max-width: 860px) {
  .bar {
    flex-wrap: wrap;
    padding: 8px 10px;
  }

  .search-field {
    flex: 1 1 70%;
  }

  .bar-tabs {
    order: 3;
    flex: 1 0 100%;
  }

  .selects {
    padding-inline: 18px;
  }

  .select-field {
    justify-content: space-between;
    width: 100%;
  }

  .select-field select {
    flex: 0 0 62%;
  }
}
</style>
