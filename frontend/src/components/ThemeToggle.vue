<script setup>
import { computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { useTheme } from '@/composables/useTheme'

// label = versi lebar dengan teks (dipakai di rail admin)
defineProps({ label: { type: Boolean, default: false } })

const { theme, cycleTheme } = useTheme()

const NAMES = { system: 'Sistem', light: 'Terang', dark: 'Gelap' }
const ICONS = { system: 'monitor', light: 'sun', dark: 'moon' }

const name = computed(() => NAMES[theme.value])
</script>

<template>
  <button
    type="button"
    class="iconbtn theme-btn"
    :class="{ wide: label }"
    :aria-label="`Tema: ${name}. Klik untuk ganti`"
    :title="`Tema: ${name}`"
    @click="cycleTheme"
  >
    <Transition name="spinf" mode="out-in">
      <AppIcon :key="theme" :name="ICONS[theme]" />
    </Transition>
    <span v-if="label">Tema: {{ name }}</span>
  </button>
</template>

<style scoped>
.theme-btn {
  color: inherit;
}

.theme-btn.wide {
  width: 100%;
  height: 46px;
  padding: 0 12px;
  gap: 12px;
  display: flex;
  justify-content: flex-start;
  align-items: center;
  font-weight: var(--weight-semibold);
  color: var(--color-rail-muted);
  border-radius: var(--radius-lg);
}

.theme-btn.wide:hover {
  color: var(--color-rail-ink);
  background: var(--color-rail-hover);
}

.spinf-enter-active,
.spinf-leave-active {
  transition:
    transform var(--duration-base) var(--ease-out),
    opacity var(--duration-fast);
}

.spinf-enter-from {
  transform: rotate(-90deg) scale(0.5);
  opacity: 0;
}

.spinf-leave-to {
  transform: rotate(90deg) scale(0.5);
  opacity: 0;
}
</style>
