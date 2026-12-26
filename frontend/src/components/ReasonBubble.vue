<script setup>
/**
 * Gelembung alasan tombol nonaktif. Memakai popover agar tampil di atas menu dan dialog.
 * Hanya untuk mata: pembaca layar mendapat alasannya lewat aria-describedby di BaseButton.
 */
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useReason } from '@/composables/useReason'

const GAP = 8
const EDGE = 8
const { reason, hide } = useReason()
const bubble = ref(null)

/** Letakkan di dekat tombolnya. Hasil false: tombolnya sudah tidak terlihat. */
function place() {
  const from = reason.anchor?.getBoundingClientRect()
  if (!from?.width || from.bottom < 0 || from.top > window.innerHeight) return false
  const { offsetWidth: width, offsetHeight: height } = bubble.value
  const left = from.left + from.width / 2 - width / 2
  const above = from.top - height - GAP
  bubble.value.style.left = `${Math.max(EDGE, Math.min(left, window.innerWidth - width - EDGE))}px`
  bubble.value.style.top = `${above < EDGE ? from.bottom + GAP : above}px`
  return true
}

// Fokus lewat keyboard sering menggulir halaman, dan menu baru menempati posisinya setelah
// terbuka. Gelembungnya mengikuti; ditutup hanya bila tombolnya keluar layar.
let frame = 0
function follow() {
  if (!reason.anchor) return
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => place() || hide())
}

watch(
  () => [reason.anchor, reason.text],
  async () => {
    await nextTick()
    if (!bubble.value) return
    // Dibuka ulang supaya selalu berada di atas menu yang dibuka belakangan.
    if (bubble.value.matches(':popover-open')) bubble.value.hidePopover()
    if (!reason.anchor?.isConnected) return
    bubble.value.showPopover?.()
    place()
    follow()
  },
)

const onKey = (event) => event.key === 'Escape' && hide()
onMounted(() => {
  window.addEventListener('scroll', follow, { capture: true, passive: true })
  window.addEventListener('resize', follow)
  // Menu yang baru terbuka mengatur posisinya di event toggle.
  window.addEventListener('toggle', follow, { capture: true })
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  window.removeEventListener('scroll', follow, { capture: true })
  window.removeEventListener('resize', follow)
  window.removeEventListener('toggle', follow, { capture: true })
  window.removeEventListener('keydown', onKey)
})
</script>

<template>
  <div ref="bubble" popover="manual" class="reason-bubble" aria-hidden="true">
    {{ reason.text }}
  </div>
</template>

<style scoped>
.reason-bubble {
  position: fixed;
  inset: auto;
  margin: 0;
  max-width: min(280px, calc(100vw - 16px));
  padding: 9px 13px;
  border: 0;
  border-radius: var(--radius-md);
  background: var(--color-ink);
  color: var(--color-bg);
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
  line-height: 1.4;
  box-shadow: var(--shadow-pop);
  pointer-events: none;
}
</style>
