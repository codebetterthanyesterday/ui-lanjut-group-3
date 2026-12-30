<script setup>
/** Sakelar mode presentasi. Hanya tampil bila fiturnya dinyalakan admin di Pengaturan. */
import AppIcon from '@/components/AppIcon.vue'
import { usePresentation } from '@/composables/usePresentation'

defineProps({
  /** Selebar menu kiri panel admin. */
  wide: { type: Boolean, default: false },
})
const { available, active, toggle } = usePresentation()
</script>

<template>
  <button
    v-if="available"
    type="button"
    role="switch"
    class="present-toggle"
    :class="{ on: active, wide }"
    :aria-checked="active"
    aria-label="Mode presentasi"
    :title="`Mode presentasi ${active ? 'aktif' : 'nonaktif'} (Shift+P)`"
    @click="toggle"
  >
    <AppIcon name="present" />
    <span class="lb">{{ wide ? 'Mode presentasi' : 'Presentasi' }}</span>
    <i class="track" aria-hidden="true"></i>
  </button>
</template>

<style scoped>
.present-toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 44px;
  padding: 0 12px;
  border: 1px solid var(--color-line-strong);
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--color-ink);
  font: inherit;
  font-size: var(--text-sm);
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background var(--duration-base),
    color var(--duration-base);
}
.track {
  position: relative;
  width: 34px;
  height: 20px;
  border-radius: 99px;
  background: var(--color-line-strong);
  transition: background var(--duration-base);
}
.track::after {
  content: '';
  position: absolute;
  inset: 3px auto 3px 3px;
  width: 14px;
  border-radius: 50%;
  background: var(--color-surface);
  transition: transform var(--duration-base) var(--ease-out);
}
.on {
  background: var(--color-accent-lime);
  border-color: transparent;
  color: var(--color-on-accent);
}
.on .track {
  background: var(--palette-dark);
}
.on .track::after {
  transform: translateX(14px);
  background: var(--palette-lime);
}
.wide {
  width: 100%;
  margin-bottom: 8px;
}
.wide .lb {
  flex: 1;
  text-align: left;
}
.present-toggle:focus-visible {
  outline: 3px solid var(--color-ink);
  outline-offset: 2px;
}
@media (max-width: 900px) {
  .present-toggle:not(.wide) {
    width: 44px;
    padding: 0;
    justify-content: center;
    border-color: transparent;
  }
  .present-toggle:not(.wide) :is(.lb, .track) {
    display: none;
  }
}
</style>
<style>
.mini .present-toggle {
  width: 44px;
  padding: 0;
  margin: 0 auto 8px;
  justify-content: center;
}
.mini .present-toggle :is(.lb, .track) {
  display: none;
}
.admin-appbar .bar-toggle {
  margin-left: auto;
  margin-right: 6px;
}
</style>
