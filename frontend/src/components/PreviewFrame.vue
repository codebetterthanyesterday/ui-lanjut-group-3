<script setup>
/**
 * Pratinjau halaman publik di panel. Halaman dirender pada lebar aslinya lalu diperkecil agar
 * muat; tanpa ini "Desktop" di HP hanya menampilkan tata letak HP.
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'

const props = defineProps({
  src: { type: String, required: true },
  title: { type: String, required: true },
  phone: { type: Boolean, default: false },
})

const stage = ref(null)
const size = ref({ width: 0, height: 0 })
const frameStyle = computed(() => {
  const width = props.phone ? 390 : 1280
  const scale = Math.min(1, (size.value.width || width) / width)
  return {
    width: `${width}px`,
    height: `${size.value.height / scale}px`,
    transform: `scale(${scale})`,
  }
})

let observer = null
watch(stage, (el) => {
  observer?.disconnect()
  if (!el || typeof ResizeObserver === 'undefined') return
  observer = new ResizeObserver(([entry]) => {
    size.value = { width: entry.contentRect.width, height: entry.contentRect.height }
  })
  observer.observe(el)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div ref="stage" class="frame" :class="{ phone }">
    <iframe :title="title" :src="src" :style="frameStyle"></iframe>
  </div>
</template>

<style scoped>
.frame {
  height: calc(100dvh - 150px);
  min-height: 480px;
  overflow: hidden;
  border: 1px solid var(--color-line);
  border-radius: 20px;
}

.frame.phone {
  max-width: 390px;
  margin-inline: auto;
}

.frame iframe {
  display: block;
  max-width: none;
  border: 0;
  transform-origin: top left;
}

@media (max-width: 860px) {
  .frame {
    height: calc(100dvh - 240px);
  }
}
</style>
