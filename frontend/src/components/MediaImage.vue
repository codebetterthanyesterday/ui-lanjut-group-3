<script setup>
/**
 * Gambar dari Media dengan placeholder (E10). Dipakai semua entitas bergambar:
 * sampul proyek, foto anggota, galeri, dan seterusnya.
 *
 * - Lazy load + decoding async, lalu fade-in saat termuat.
 * - Ukuran tetap sebelum gambar datang: pakai `ratio` (mis. "4 / 3"), atau tanpa ratio
 *   untuk mengisi wadah induk (induk yang mengatur ukuran, mis. lewat aspect-ratio).
 * - Placeholder tampil bila `src` kosong ATAU gambar gagal dimuat, jadi tidak pernah ada
 *   ikon gambar rusak. Slot `placeholder` untuk ilustrasi khusus (mis. ProjectArt).
 *
 * Props: src, alt, ratio, tone (blue | sage | lime), fit (cover | contain), eager, priority
 * Emit : load, error
 */
import { computed, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'

const props = defineProps({
  src: { type: String, default: '' },
  alt: { type: String, default: '' },
  ratio: { type: [String, Number], default: null },
  tone: { type: String, default: 'blue' },
  fit: { type: String, default: 'cover' },
  /** Untuk gambar di atas lipatan (mis. hero detail): dimuat langsung, bukan lazy. */
  eager: { type: Boolean, default: false },
  /** Gambar utama halaman (LCP): fetchpriority="high". */
  priority: { type: Boolean, default: false },
})
const emit = defineEmits(['load', 'error'])

const loaded = ref(false)
const failed = ref(false)

watch(
  () => props.src,
  () => {
    loaded.value = false
    failed.value = false
  },
)

function onLoad() {
  loaded.value = true
  emit('load')
}

function onError() {
  failed.value = true
  emit('error')
}

const hasImage = computed(() => Boolean(props.src) && !failed.value)
const showPlaceholder = computed(() => !hasImage.value || !loaded.value)
const toneClass = computed(() =>
  ['blue', 'sage', 'lime'].includes(props.tone) ? props.tone : 'blue',
)
const style = computed(() => (props.ratio ? { aspectRatio: String(props.ratio) } : {}))
</script>

<template>
  <div
    class="media-image"
    :class="[toneClass, { fill: !ratio, ready: hasImage && loaded }]"
    :style="style"
  >
    <div
      v-if="showPlaceholder"
      class="ph"
      :role="hasImage ? undefined : 'img'"
      :aria-label="hasImage ? undefined : alt || undefined"
      :aria-hidden="hasImage ? 'true' : undefined"
    >
      <slot name="placeholder">
        <span class="ph-default">
          <AppIcon name="image" :size="28" />
        </span>
      </slot>
    </div>
    <img
      v-if="hasImage"
      :src="src"
      :alt="alt"
      :loading="eager ? 'eager' : 'lazy'"
      decoding="async"
      :style="{ objectFit: fit }"
      :fetchpriority="priority ? 'high' : undefined"
      @load="onLoad"
      @error="onError"
    />
  </div>
</template>

<style scoped>
.media-image {
  position: relative;
  overflow: hidden;
  width: 100%;
}

.media-image.fill {
  position: absolute;
  inset: 0;
}

.ph,
img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

img {
  display: block;
  opacity: 0;
  transition: opacity var(--duration-base) var(--ease-out);
}

.ready img {
  opacity: 1;
}

/* Placeholder bawaan: blok warna nada dengan lingkaran ala ilustrasi prototype. */
.ph-default {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  overflow: hidden;
  background: var(--ph-bg);
  color: var(--palette-dark);
}

.ph-default::before,
.ph-default::after {
  content: '';
  position: absolute;
  border-radius: 50%;
}

.ph-default::before {
  width: 70%;
  aspect-ratio: 1;
  top: -28%;
  right: -12%;
  background: var(--palette-white);
  opacity: 0.35;
}

.ph-default::after {
  width: 42%;
  aspect-ratio: 1;
  bottom: -22%;
  left: -6%;
  background: var(--ph-acc);
  opacity: 0.9;
}

.ph-default :deep(svg) {
  position: relative;
  z-index: 1;
  opacity: 0.55;
}

.blue {
  --ph-bg: var(--palette-blue);
  --ph-acc: var(--palette-lime);
}

.sage {
  --ph-bg: var(--palette-sage);
  --ph-acc: var(--palette-lime);
}

.lime {
  --ph-bg: var(--palette-lime);
  --ph-acc: var(--palette-sage);
}

@media (prefers-reduced-motion: reduce) {
  img {
    transition: none;
  }
}
</style>
