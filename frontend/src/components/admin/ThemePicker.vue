<script setup>
// Pilihan tema untuk menu akun panel: tiga tombol, bukan satu tombol yang berputar.
import AppIcon from '@/components/AppIcon.vue'
import { useTheme } from '@/composables/useTheme'

const { theme, setTheme } = useTheme()
const OPTIONS = [
  { value: 'system', label: 'Ikuti sistem', icon: 'monitor' },
  { value: 'light', label: 'Terang', icon: 'sun' },
  { value: 'dark', label: 'Gelap', icon: 'moon' },
]
</script>

<template>
  <div class="theme-picker" role="group" aria-label="Tema" @click.stop>
    <span>Tema</span>
    <button
      v-for="option in OPTIONS"
      :key="option.value"
      type="button"
      class="iconbtn"
      :aria-label="option.label"
      :title="option.label"
      :aria-pressed="theme === option.value"
      @click="setTheme(option.value)"
    >
      <AppIcon :name="option.icon" :size="18" />
    </button>
  </div>
</template>

<style scoped>
.theme-picker {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 6px 4px 12px;
  font-weight: var(--weight-semibold);
}

.theme-picker span {
  flex: 1;
}

.theme-picker .iconbtn[aria-pressed='true'] {
  background: var(--panel-soft);
}
</style>
