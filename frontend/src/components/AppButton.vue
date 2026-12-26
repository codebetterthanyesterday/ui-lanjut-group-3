<script setup>
import { computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import BaseButton from '@/components/BaseButton.vue'

/**
 * Tombol serbaguna.
 * Props:
 *  - variant  : 'primary' | 'accent' | 'soft' | 'ghost' | 'danger'
 *  - size     : 'sm' untuk tombol kecil (kosong = normal)
 *  - block    : lebar penuh
 *  - icon / iconRight : nama ikon AppIcon di kiri / kanan (kanan bergeser saat hover)
 *  - loading  : spinner menempati ruang ikon; label dan lebar tombol tetap
 *  - disabled / disabledReason : nonaktif, dan alasannya (lihat BaseButton)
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
  disabledReason: { type: String, default: '' },
  to: { type: [String, Object], default: null },
  href: { type: String, default: '' },
  type: { type: String, default: 'button' },
})

// Tanpa ikon tidak ada ruang untuk spinner, jadi spinner menutupi label yang disamarkan.
const veiled = computed(() => props.loading && !props.icon && !props.iconRight)
const classes = computed(() => [
  'btn',
  props.variant,
  props.size,
  { block: props.block, veiled: veiled.value },
])
</script>

<template>
  <BaseButton
    :to="to"
    :href="href"
    :type="type"
    :class="classes"
    :disabled="disabled"
    :disabled-reason="disabledReason"
    :loading="loading"
  >
    <span v-if="loading && (icon || veiled)" class="spin" aria-hidden="true"></span>
    <AppIcon v-else-if="icon" :name="icon" :size="18" />
    <span class="lbl"><slot /></span>
    <span v-if="loading && !icon && iconRight" class="spin" aria-hidden="true"></span>
    <AppIcon v-else-if="iconRight" class="arr" :name="iconRight" :size="18" />
  </BaseButton>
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

.btn:hover:not(:disabled, [aria-disabled='true'])::before {
  transform: none;
}

.btn:active:not(:disabled, [aria-disabled='true']) {
  transform: scale(0.95);
}

.btn:is(:disabled, [aria-disabled='true']) {
  cursor: not-allowed;
}

.lbl {
  display: contents;
}

.veiled .lbl {
  display: inline-flex;
  align-items: center;
  gap: inherit;
  opacity: 0;
}

.veiled .spin {
  position: absolute;
  inset: 0;
  margin: auto;
}

.btn .arr {
  transition: transform 0.35s var(--ease-out);
}

.btn:hover:not(:disabled, [aria-disabled='true']) .arr {
  transform: translateX(4px);
}

.btn.primary {
  background: var(--color-primary);
  color: var(--color-on-primary);
}

.btn.primary::before {
  background: light-dark(var(--palette-lime), var(--palette-paper));
}

.btn.primary:hover:not(:disabled, [aria-disabled='true']) {
  color: var(--color-on-accent);
}

.btn.accent {
  background: var(--color-accent-lime);
  color: var(--color-on-accent);
}

.btn.accent::before {
  background: var(--palette-dark);
}

.btn.accent:hover:not(:disabled, [aria-disabled='true']) {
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

.btn.ghost:hover:not(:disabled, [aria-disabled='true']) {
  color: var(--color-bg);
}

.btn.danger {
  background: var(--color-danger);
  color: var(--color-on-danger);
}

/* Nonaktif: satu tampilan untuk semua varian. Tombol yang loading tetap memakai warnanya. */
.btn.btn:is(:disabled, [aria-disabled='true']):not([aria-busy='true']) {
  background: var(--disabled-bg);
  border-color: transparent;
  color: var(--disabled-ink);
}

.btn.btn.ghost:is(:disabled, [aria-disabled='true']):not([aria-busy='true']) {
  background: transparent;
  border-color: var(--color-line-strong);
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
  flex: none;
  width: 18px;
  height: 18px;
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
