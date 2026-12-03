<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'

/**
 * Tombol serbaguna.
 * Props:
 *  - variant  : 'primary' | 'accent' | 'soft' | 'ghost' | 'danger'
 *  - size     : 'sm' untuk tombol kecil (kosong = normal)
 *  - block    : lebar penuh
 *  - icon / iconRight : nama ikon AppIcon di kiri / kanan (kanan bergeser saat hover)
 *  - loading  : tampilkan spinner dan nonaktifkan tombol
 *  - to       : rute tujuan -> dirender sebagai RouterLink
 *  - href     : URL luar -> dirender sebagai <a>
 * Event click diteruskan apa adanya ke elemen tombol.
 */
const props = defineProps({
  variant: {
    type: String,
    default: 'primary',
    validator: (v) => ['primary', 'accent', 'soft', 'ghost', 'danger'].includes(v),
  },
  size: { type: String, default: '' },
  block: { type: Boolean, default: false },
  icon: { type: String, default: '' },
  iconRight: { type: String, default: '' },
  loading: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  to: { type: [String, Object], default: null },
  href: { type: String, default: '' },
  type: { type: String, default: 'button' },
})

const classes = computed(() => ['btn', props.variant, props.size, { block: props.block }])
</script>

<template>
  <RouterLink v-if="to" :to="to" :class="classes">
    <AppIcon v-if="icon" :name="icon" :size="18" />
    <slot />
    <AppIcon v-if="iconRight" class="arr" :name="iconRight" :size="18" />
  </RouterLink>

  <a v-else-if="href" :href="href" :class="classes">
    <AppIcon v-if="icon" :name="icon" :size="18" />
    <slot />
    <AppIcon v-if="iconRight" class="arr" :name="iconRight" :size="18" />
  </a>

  <button
    v-else
    :type="type"
    :class="classes"
    :disabled="disabled || loading"
    :aria-busy="loading || undefined"
  >
    <span v-if="loading" class="spin" aria-hidden="true"></span>
    <AppIcon v-else-if="icon" :name="icon" :size="18" />
    <slot />
    <AppIcon v-if="iconRight && !loading" class="arr" :name="iconRight" :size="18" />
  </button>
</template>

<style scoped>
.btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 52px;
  padding: 0 24px;
  border-radius: var(--radius-pill);
  border: 1.5px solid transparent;
  font-weight: 700;
  font-size: var(--text-base);
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  isolation: isolate;
  text-decoration: none;
  user-select: none;
  transition:
    transform 0.25s var(--ease-spring),
    color var(--duration-base),
    border-color var(--duration-base),
    opacity var(--duration-fast);
}

/* Lapisan warna yang naik dari bawah saat hover */
.btn::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  transform: translateY(101%);
  transition: transform var(--duration-slow) var(--ease-out);
}

.btn:hover:not(:disabled)::before {
  transform: none;
}

.btn:active:not(:disabled) {
  transform: scale(0.95);
}

.btn:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.btn .arr {
  transition: transform 0.35s var(--ease-out);
}

.btn:hover .arr {
  transform: translateX(4px);
}

.btn.primary {
  background: var(--color-primary);
  color: var(--color-on-primary);
}

.btn.primary::before {
  background: light-dark(var(--palette-lime), var(--palette-paper));
}

.btn.primary:hover:not(:disabled) {
  color: var(--color-on-accent);
}

.btn.accent {
  background: var(--color-accent-lime);
  color: var(--color-on-accent);
}

.btn.accent::before {
  background: var(--palette-dark);
}

.btn.accent:hover:not(:disabled) {
  color: var(--palette-lime);
}

.btn.soft {
  background: var(--color-surface-2);
  color: var(--color-ink);
}

.btn.soft::before {
  background: var(--color-line-strong);
}

.btn.ghost {
  background: transparent;
  border-color: var(--color-ink);
  color: var(--color-ink);
}

.btn.ghost::before {
  background: var(--color-ink);
}

.btn.ghost:hover:not(:disabled) {
  color: var(--color-bg);
}

.btn.danger {
  background: var(--color-danger);
  color: var(--color-on-danger);
}

.btn.sm {
  min-height: 38px;
  padding: 0 16px;
  font-size: var(--text-sm);
}

.btn.block {
  width: 100%;
}

.spin {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 2px solid currentColor;
  border-right-color: transparent;
  animation: spin 0.7s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
