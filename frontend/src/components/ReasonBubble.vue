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

function place() {
  const from = reason.anchor.getBoundingClientRect()
  const { offsetWidth: width, offsetHeight: height } = bubble.value
  const left = from.left + from.width / 2 - width / 2
  const above = from.top - height - GAP
  bubble.value.style.left = `${Math.max(EDGE, Math.min(left, window.innerWidth - width - EDGE))}px`
  bubble.value.style.top = `${above < EDGE ? from.bottom + GAP : above}px`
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
  },
)

const close = () => hide()
const onKey = (event) => event.key === 'Escape' && hide()
onMounted(() => {
  window.addEventListener('scroll', close, { capture: true, passive: true })
  window.addEventListener('resize', close)
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', close, { capture: true })
  window.removeEventListener('resize', close)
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
