<script setup>
/** Pilihan keadaan API untuk demo Modul 6: normal, lambat, gagal, kosong. */
import { API_MODES, useApiSimulator } from '@/composables/useApiSimulator'

const emit = defineEmits(['change'])
const { mode } = useApiSimulator()
</script>

<template>
  <div class="seg small" role="group" aria-label="Keadaan API">
    <button
      v-for="m in API_MODES"
      :key="m.key"
      type="button"
      :aria-pressed="mode === m.key"
      @click="emit('change', m.key)"
    >
      {{ m.label }}
    </button>
  </div>
</template>
