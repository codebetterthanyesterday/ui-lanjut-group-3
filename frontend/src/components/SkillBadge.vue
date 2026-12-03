<script setup>
// Chip kecil untuk nama skill/teknologi. tone: '' | 'blue' | 'sage' | 'lime' | 'line'
defineProps({
  label: { type: String, required: true },
  tone: { type: String, default: '' },
})
</script>

<template>
  <span class="chip" :class="tone">{{ label }}</span>
</template>

<style scoped>
.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 11px;
  border-radius: var(--radius-pill);
  font-size: var(--text-xs);
  font-weight: 700;
  background: var(--color-surface-2);
  color: var(--color-ink);
  white-space: nowrap;
  flex: none;
}

.chip.blue {
  background: var(--color-accent-blue);
  color: var(--color-on-accent);
}

.chip.sage {
  background: var(--color-accent-sage);
  color: var(--color-on-accent);
}

.chip.lime {
  background: var(--color-accent-lime);
  color: var(--color-on-accent);
}

.chip.line {
  background: transparent;
  box-shadow: inset 0 0 0 1.5px var(--color-line-strong);
}
</style>
