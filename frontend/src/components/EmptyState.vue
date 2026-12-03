<script setup>
import AppIcon from '@/components/AppIcon.vue'

/**
 * Kotak keadaan kosong / error: ilustrasi ikon bergoyang, judul, teks, dan slot tombol aksi.
 * Props: title, text, icon (nama AppIcon), err (gaya merah untuk error)
 */
defineProps({
  title: { type: String, required: true },
  text: { type: String, default: '' },
  icon: { type: String, default: 'search' },
  err: { type: Boolean, default: false },
})
</script>

<template>
  <div class="state" :class="{ err }" :role="err ? 'alert' : 'status'">
    <div class="ill" aria-hidden="true"><AppIcon :name="icon" :size="34" /></div>
    <div>
      <h3>{{ title }}</h3>
      <p v-if="text">{{ text }}</p>
      <div v-if="$slots.default" class="acts"><slot /></div>
    </div>
  </div>
</template>

<style scoped>
.state {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 24px;
  align-items: center;
  padding: 36px 0;
  border-bottom: 1.5px solid var(--color-line-strong);
}

.ill {
  width: 96px;
  height: 96px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--color-accent-sage);
  color: var(--color-on-accent);
  animation: bob 3s ease-in-out infinite;
}

@keyframes bob {
  50% {
    transform: translateY(-6px) rotate(-4deg);
  }
}

.state.err .ill {
  background: var(--color-danger-bg);
  color: var(--color-danger);
}

h3 {
  font-size: clamp(28px, 3.4vw, 42px);
  font-weight: var(--weight-bold);
}

p {
  color: var(--color-muted);
  max-width: 48ch;
  margin-top: 6px;
  font-size: 17px;
}

.acts {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 16px;
}

@media (max-width: 600px) {
  .state {
    grid-template-columns: 1fr;
    gap: 14px;
  }

  .ill {
    width: 72px;
    height: 72px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ill {
    animation: none;
  }
}
</style>
