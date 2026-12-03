<script setup>
import { computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { useTheme } from '@/composables/useTheme'

const { theme, cycleTheme } = useTheme()

const LABELS = { system: 'Tema: ikut sistem', light: 'Tema: terang', dark: 'Tema: gelap' }
const ICONS = { system: 'monitor', light: 'sun', dark: 'moon' }

const label = computed(() => LABELS[theme.value])
</script>

<template>
  <button
    type="button"
    class="theme-toggle"
    :aria-label="`${label}. Klik untuk mengganti.`"
    :title="label"
    @click="cycleTheme"
  >
    <Transition name="spin" mode="out-in">
      <AppIcon :key="theme" :name="ICONS[theme]" :size="19" />
    </Transition>
  </button>
</template>

<style scoped>
.theme-toggle {
  flex: none;
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: var(--radius-pill);
  background: transparent;
  color: inherit;
  cursor: pointer;
  transition: background var(--duration-fast);
}

.theme-toggle:hover {
  background: var(--color-line);
}

.spin-enter-active,
.spin-leave-active {
  transition:
    transform var(--duration-base) var(--ease-out),
    opacity var(--duration-fast);
}

.spin-enter-from {
  transform: rotate(-90deg) scale(0.5);
  opacity: 0;
}

.spin-leave-to {
  transform: rotate(90deg) scale(0.5);
  opacity: 0;
}
</style>
