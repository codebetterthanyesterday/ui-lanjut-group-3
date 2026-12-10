<script setup>
/**
 * Galeri di detail proyek (E10-03): grid gambar berasio tetap (lazy) dengan keterangan.
 * Klik membuka GalleryLightbox; saat ditutup, fokus kembali ke thumbnail terakhir.
 * Galeri kosong tidak dirender sama sekali (induk memakai v-if).
 */
import { computed, nextTick, ref } from 'vue'
import GalleryLightbox from '@/components/GalleryLightbox.vue'
import MediaImage from '@/components/MediaImage.vue'

const props = defineProps({
  items: { type: Array, required: true },
  title: { type: String, default: 'Galeri' },
  /** Nada placeholder bila gambar gagal dimuat (tone proyek). */
  tone: { type: String, default: 'blue' },
})

const images = computed(() => props.items.map((item) => ({ ...item, tone: props.tone })))
const open = ref(null) // indeks gambar di lightbox, atau null
const thumbs = ref([])

async function close() {
  const last = open.value
  open.value = null
  await nextTick()
  thumbs.value[last]?.focus()
}
</script>

<template>
  <section class="gallery" aria-labelledby="gallery-title">
    <h2 id="gallery-title">{{ title }}</h2>
    <ul class="grid">
      <li v-for="(image, index) in images" :key="image.id ?? image.url">
        <figure>
          <button
            :ref="(el) => (thumbs[index] = el)"
            type="button"
            class="thumb"
            :aria-label="`Perbesar gambar ${index + 1} dari ${images.length}${image.caption ? `: ${image.caption}` : ''}`"
            @click="open = index"
          >
            <MediaImage :src="image.url" :alt="image.alt || ''" :tone="tone" ratio="4 / 3" />
          </button>
          <figcaption v-if="image.caption">{{ image.caption }}</figcaption>
        </figure>
      </li>
    </ul>

    <GalleryLightbox
      v-if="open !== null"
      v-model:index="open"
      :items="images"
      :label="title"
      @close="close"
    />
  </section>
</template>

<style scoped>
.gallery {
  margin-top: clamp(48px, 7vw, 96px);
}

h2 {
  font-size: clamp(28px, 3.6vw, 44px);
  font-weight: var(--weight-black);
  letter-spacing: -0.04em;
  padding-bottom: var(--space-4);
  border-bottom: 1.5px solid var(--color-ink);
}

.grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-5) var(--space-4);
  padding: 0;
  margin: var(--space-5) 0 0;
  list-style: none;
}

figure {
  margin: 0;
}

.thumb {
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  border-radius: var(--radius-2xl);
  overflow: hidden;
  background: none;
  cursor: zoom-in;
}

.thumb :deep(img) {
  transition:
    opacity var(--duration-base) var(--ease-out),
    transform 0.8s var(--ease-out);
}

.thumb:hover :deep(img) {
  transform: scale(1.04);
}

.thumb:focus-visible {
  outline: 3px solid var(--color-ink);
  outline-offset: 3px;
}

figcaption {
  margin-top: var(--space-2);
  color: var(--color-muted);
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
}

@media (max-width: 900px) {
  .grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 480px) {
  .grid {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-4);
  }
}

@media (prefers-reduced-motion: reduce) {
  .thumb :deep(img) {
    transition: none;
  }
}
</style>
