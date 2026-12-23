<script setup>
import { onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { pageDirection, wipeFor } from '@/router/transition'

/**
 * Tirai warna saat pindah halaman: menyapu layar sambil menampilkan judul halaman tujuan.
 * Warna mengikuti halaman (meta.wipe) atau pita anggota/proyek di halaman detail.
 * Arah: naik saat masuk lebih dalam, turun saat kembali.
 */

// Sedikit lebih lama dari --duration-wipe (0.72s) agar animasi selesai sebelum tirai dilepas.
const WIPE_LIFETIME = 760

const router = useRouter()
const wipe = ref(null)
let timer = null

const stop = router.afterEach((to, from, failure) => {
  // Lewati muat pertama, navigasi gagal/dibatalkan, dan perubahan hash/query di halaman yang sama.
  if (failure || from.matched.length === 0 || to.path === from.path) return

  clearTimeout(timer)
  const info = wipeFor(to)
  if (!info) {
    wipe.value = null
    return
  }

  const key = Date.now()
  wipe.value = { key, ...info, dir: pageDirection(to, from) }
  timer = setTimeout(() => {
    if (wipe.value?.key === key) wipe.value = null
  }, WIPE_LIFETIME)
})

onUnmounted(() => {
  stop()
  clearTimeout(timer)
})
</script>

<template>
  <div
    v-if="wipe"
    :key="wipe.key"
    class="wipe"
    :class="wipe.dir"
    :style="{ '--wipe': wipe.color }"
    aria-hidden="true"
  >
    <span>{{ wipe.title }}</span>
  </div>
</template>

<style scoped>
.wipe {
  position: fixed;
  inset: 0;
  z-index: var(--z-wipe);
  pointer-events: none;
  /* Kaca berwarna: halaman lama masih samar di baliknya. */
  background: color-mix(in srgb, var(--wipe) 72%, transparent);
  -webkit-backdrop-filter: blur(26px) saturate(1.4);
  backdrop-filter: blur(26px) saturate(1.4);
  display: grid;
  place-items: center;
  animation: wipe var(--duration-wipe) var(--ease-wipe) both;
}

.wipe.back {
  animation-name: wipe-back;
}

.wipe span {
  font-weight: var(--weight-black);
  font-size: clamp(48px, 10vw, 140px);
  letter-spacing: -0.055em;
  color: var(--color-on-accent);
  animation: wipe-title var(--duration-wipe) var(--ease-out) both;
}

/* Naik: tirai masuk dari bawah, menutup layar, lalu keluar ke atas. */
@keyframes wipe {
  0% {
    clip-path: inset(100% 0 0 0);
  }
  42%,
  58% {
    clip-path: inset(0 0 0 0);
  }
  100% {
    clip-path: inset(0 0 100% 0);
  }
}

/* Turun: kebalikannya, untuk navigasi kembali. */
@keyframes wipe-back {
  0% {
    clip-path: inset(0 0 100% 0);
  }
  42%,
  58% {
    clip-path: inset(0 0 0 0);
  }
  100% {
    clip-path: inset(100% 0 0 0);
  }
}

@keyframes wipe-title {
  0%,
  20% {
    opacity: 0;
    transform: translateY(30px);
  }
  45%,
  60% {
    opacity: 1;
    transform: none;
  }
  90% {
    opacity: 0;
    transform: translateY(-20px);
  }
}

@media (prefers-reduced-transparency: reduce) {
  .wipe {
    background: var(--wipe);
  }
}

@media (prefers-reduced-motion: reduce) {
  .wipe {
    display: none;
  }
}
</style>
