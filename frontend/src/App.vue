<script setup>
import { defineAsyncComponent, onMounted, onUnmounted } from 'vue'
import { RouterView } from 'vue-router'
import AppToast from '@/components/AppToast.vue'
import ReasonBubble from '@/components/ReasonBubble.vue'
import PageWipe from '@/components/PageWipe.vue'
import { usePresentation } from '@/composables/usePresentation'

// Dimuat hanya saat mode presentasi aktif, jadi pengunjung biasa tidak ikut mengunduhnya.
const PresentationLayer = defineAsyncComponent(
  () => import('@/components/presentation/PresentationLayer.vue'),
)
const { active, reloadKey, toggle } = usePresentation()

/** Shift+P menyalakan atau mematikan mode presentasi, kecuali saat mengetik. */
function onKey(event) {
  if (!event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return
  if (event.key?.toLowerCase() !== 'p') return
  if (event.target.closest?.('input, textarea, select, [contenteditable]')) return
  toggle()
}
onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <RouterView :key="reloadKey" />
  <PageWipe />
  <AppToast />
  <ReasonBubble />
  <PresentationLayer v-if="active" />
</template>
