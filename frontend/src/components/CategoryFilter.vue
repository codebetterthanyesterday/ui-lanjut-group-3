<script setup>
import { computed } from 'vue'
import CategoryIcon from '@/components/CategoryIcon.vue'

/**
 * Deretan tombol tab filter kategori dengan stabilo lime aktif (sesuai prototype).
 * Mendukung format opsi { value, label, count } maupun tuple [value, label, count].
 */
const props = defineProps({
  modelValue: { type: String, default: 'all' },
  options: { type: Array, required: true },
  label: { type: String, default: 'Filter kategori' },
})

defineEmits(['update:modelValue'])

const normalizedOptions = computed(() =>
  props.options.map((option) =>
    Array.isArray(option) ? { value: option[0], label: option[1], count: option[2] } : option,
  ),
)
</script>

<template>
  <div class="filters" role="tablist" :aria-label="label">
    <button
      v-for="option in normalizedOptions"
      :key="option.value"
      type="button"
      role="tab"
      :aria-selected="modelValue === option.value"
      :class="{ on: modelValue === option.value }"
      @click="$emit('update:modelValue', option.value)"
    >
      <CategoryIcon
        v-if="option.withIcon"
        :icon="option.icon"
        :name="option.label"
        :slug="option.value"
        class="cat-icon"
      />
      {{ option.label }}<sup v-if="option.count != null">{{ option.count }}</sup>
    </button>
  </div>
</template>

<style scoped>
.filters {
  display: flex;
  gap: 4px 18px;
  flex-wrap: wrap;
}

.filters button {
  position: relative;
  isolation: isolate;
  flex: none;
  background: none;
  border: 0;
  padding: 6px 0;
  font-weight: 700;
  font-size: 17px;
  color: var(--color-muted);
  cursor: pointer;
  transition: color var(--duration-fast);
}

.filters button:hover {
  color: var(--color-ink);
}

.filters button.on {
  color: var(--color-on-accent);
}

.filters button.on::before {
  content: '';
  position: absolute;
  left: -7px;
  right: -10px;
  top: 6px;
  bottom: 6px;
  background: var(--color-accent-lime);
  z-index: -1;
  border-radius: 3px;
  transform: rotate(-1.5deg);
  animation: mark 0.35s var(--ease-out);
}

@keyframes mark {
  from {
    clip-path: inset(0 100% 0 0);
  }
  to {
    clip-path: inset(0 0 0 0);
  }
}

.filters sup {
  font-size: 11px;
  margin-left: 2px;
  font-variant-numeric: tabular-nums;
}

@media (max-width: 900px) {
  .filters {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    width: 100%;
    padding: 2px 10px 2px 6px;
    margin-inline: -6px;
  }

  .filters::-webkit-scrollbar {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .filters button.on::before {
    animation: none;
  }
}

/* Ikon kategori di chip filter Karya (E10-07). */
.filters .cat-icon {
  --size: 22px;
  margin-right: 6px;
  vertical-align: -4px;
}
</style>
