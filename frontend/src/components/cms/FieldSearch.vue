<script setup>
// Cari isian di halaman yang panjang. Editor yang membuka seksinya dan memfokuskan isiannya.
import { computed, ref, useId } from 'vue'
import AppIcon from '@/components/AppIcon.vue'

const props = defineProps({
  sections: { type: Object, required: true },
})

const emit = defineEmits(['go'])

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

function go(entry) {
  query.value = ''
  open.value = false
  emit('go', entry.path)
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
  flex: 1;
  align-items: center;
  gap: 8px;
  min-width: 0;
  max-width: 320px;
  height: 40px;
  padding: 0 12px;
  border-radius: var(--radius-md);
  color: var(--color-muted);
}

.field-search:focus-within {
  box-shadow: 0 0 0 2px var(--color-ink);
}

@media (pointer: coarse) {
  .field-search {
    height: 44px;
  }

  .field-search input {
    height: 100%;
  }
}

.field-search input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: none;
  color: var(--color-ink);
  font-size: var(--text-base);
}

.results {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 5;
  width: max(100%, 280px);
  margin: 0;
  padding: 6px;
  border: 1px solid var(--glass-edge);
  border-radius: var(--radius-xl);
  background: var(--glass-pop);
  box-shadow: var(--glass-shadow);
  -webkit-backdrop-filter: var(--glass-filter);
  backdrop-filter: var(--glass-filter);
  list-style: none;
}

.results button {
  display: grid;
  width: 100%;
  padding: 8px 10px;
  border: 0;
  border-radius: 11px;
  background: none;
  color: var(--color-ink);
  font-weight: var(--weight-semibold);
  text-align: left;
  cursor: pointer;
}

.results button:hover {
  background: var(--panel-hover);
}

.results small {
  color: var(--color-muted);
  font-size: var(--text-xs);
}
</style>
