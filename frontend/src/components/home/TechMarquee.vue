<script setup>
import { computed } from 'vue'

// Pita teks berjalan; daftar digandakan supaya animasi -50% tersambung mulus.
const props = defineProps({ items: { type: Array, required: true } })
const loop = computed(() => [...props.items, ...props.items])
</script>

<template>
  <div class="marquee" aria-hidden="true">
    <div class="tr">
      <span v-for="(t, i) in loop" :key="i">{{ t }}</span>
    </div>
  </div>
</template>

<style scoped>
.marquee {
  overflow: hidden;
  border-block: 1.5px solid var(--color-ink);
  padding-block: 14px;
  background: var(--color-bg);
}

.tr {
  display: flex;
  width: max-content;
  animation: mq 32s linear infinite;
}

.marquee:hover .tr {
  animation-play-state: paused;
}

span {
  font-weight: var(--weight-bold);
  font-size: clamp(22px, 2.6vw, 34px);
  letter-spacing: -0.03em;
  padding-right: 28px;
  display: flex;
  align-items: center;
  gap: 28px;
  white-space: nowrap;
}

span::after {
  content: '';
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--color-accent-lime);
  box-shadow: inset 0 0 0 1.5px var(--palette-dark);
}

span:nth-child(3n + 2)::after {
  background: var(--color-accent-sage);
}

span:nth-child(3n)::after {
  background: var(--color-accent-blue);
  border-radius: 3px;
  transform: rotate(45deg);
}

@keyframes mq {
  to {
    transform: translateX(-50%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .tr {
    animation: none;
  }
}
</style>
