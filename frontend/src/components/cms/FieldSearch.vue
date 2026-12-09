<script setup>
// Cari isian di halaman yang panjang, lalu lompat ke seksinya dan fokuskan isiannya.
import { computed, nextTick, ref, useId } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { fieldId } from './fieldId'

const props = defineProps({
  sections: { type: Object, required: true },
})

const query = ref('')
const open = ref(false)
const listId = `cari-${useId()}`

const entries = computed(() =>
  Object.entries(props.sections).flatMap(([name, section]) =>
    Object.entries(section.fields).map(([field, schema]) => ({
      path: `${name}.${field}`,
      label: schema.label,
      section: section.label,
    })),
  ),
)

const matches = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return []
  return entries.value
    .filter((entry) => `${entry.section} ${entry.label}`.toLowerCase().includes(q))
    .slice(0, 8)
})

async function go(entry) {
  query.value = ''
  open.value = false
  await nextTick()
  const el = document.getElementById(fieldId(entry.path))
  el?.closest('.cms-field')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  const focusable = el?.matches('input, textarea, select, button')
    ? el
    : el?.querySelector('input, textarea, select, button')
  focusable?.focus({ preventScroll: true })
}

function onEnter() {
  if (matches.value.length) go(matches.value[0])
}
</script>

<template>
  <div class="field-search" @focusout="open = false" @focusin="open = true">
    <AppIcon name="search" :size="18" />
    <input
      v-model="query"
      type="search"
      placeholder="Cari isian, mis. judul"
      aria-label="Cari isian"
      role="combobox"
      :aria-expanded="open && matches.length > 0"
      :aria-controls="listId"
      @keydown.enter.prevent="onEnter"
      @keydown.esc="query = ''"
    />
    <ul v-if="open && matches.length" :id="listId" class="results" role="listbox">
      <li v-for="entry in matches" :key="entry.path" role="option">
        <button type="button" @mousedown.prevent="go(entry)">
          <small>{{ entry.section }}</small>
          {{ entry.label }}
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.field-search {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 14px;
  border-radius: var(--radius-pill);
  border: 1.5px solid var(--color-line-strong);
  background: var(--color-surface);
}

.field-search input {
  flex: 1;
  min-width: 0;
  border: 0;
  background: none;
  font: inherit;
  font-weight: var(--weight-semibold);
  color: var(--color-ink);
  outline: none;
}

.results {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  z-index: 5;
  list-style: none;
  margin: 0;
  padding: 6px;
  border-radius: var(--radius-xl);
  border: 1.5px solid var(--color-ink);
  background: var(--color-surface);
  box-shadow: var(--shadow-pop);
}

.results button {
  display: grid;
  width: 100%;
  text-align: left;
  padding: 8px 10px;
  border: 0;
  border-radius: var(--radius-md);
  background: none;
  font: inherit;
  font-weight: var(--weight-semibold);
  color: var(--color-ink);
  cursor: pointer;
}

.results button:hover {
  background: var(--palette-lime);
  color: var(--palette-dark);
}

.results small {
  color: var(--color-muted);
  font-size: var(--text-xs);
}
</style>
