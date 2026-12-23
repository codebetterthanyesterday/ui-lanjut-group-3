<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { wipeFor } from '@/router/transition'

/**
 * Cahaya latar situs publik: tiga pendar warna palet yang bergerak pelan mengikuti kursor
 * dan scroll. Ini yang membuat lapisan kaca di atasnya punya sesuatu untuk dibiaskan.
 * Pendar utama mengikuti warna halaman (sama dengan warna tirai).
 */
const route = useRoute()
const tone = computed(() => wipeFor(route)?.color ?? 'var(--color-accent-lime)')
const el = ref(null)
let frame = 0
let x = 0
let y = 0

function paint() {
  frame = 0
  el.value?.style.setProperty('--mx', x.toFixed(3))
  el.value?.style.setProperty('--my', y.toFixed(3))
  el.value?.style.setProperty('--sy', String(Math.round(window.scrollY)))
}
const queue = () => (frame ||= requestAnimationFrame(paint))
function onMove(event) {
  if (event.pointerType !== 'mouse') return
  x = event.clientX / window.innerWidth - 0.5
  y = event.clientY / window.innerHeight - 0.5
  queue()
}

onMounted(() => {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  window.addEventListener('pointermove', onMove, { passive: true })
  window.addEventListener('scroll', queue, { passive: true })
})
onUnmounted(() => {
  cancelAnimationFrame(frame)
  window.removeEventListener('pointermove', onMove)
  window.removeEventListener('scroll', queue)
})
</script>

<template>
  <div ref="el" class="ambient" :style="{ '--page-tone': tone }" aria-hidden="true">
    <i class="main"></i><i class="cool"></i><i class="soft"></i>
  </div>
</template>
