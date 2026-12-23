<script setup>
/**
 * Lightbox galeri (E10-03): overlay penuh dengan gambar besar, keterangan, dan "n / total".
 * - Tombol Sebelumnya / Berikutnya / Tutup; panah kiri/kanan dan Esc; geser di HP.
 * - Fokus terkunci di dalam dialog; induk mengembalikan fokus ke thumbnail saat ditutup.
 * - Scroll halaman dikunci selama terbuka. Gambar gagal dimuat -> placeholder MediaImage.
 *
 * Props: items [{ url, alt, caption }], index (gambar yang tampil)
 * Emit : update:index, close
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import MediaImage from '@/components/MediaImage.vue'

const props = defineProps({
  items: { type: Array, required: true },
  index: { type: Number, default: 0 },
  label: { type: String, default: 'Galeri' },
})
const emit = defineEmits(['update:index', 'close'])

const dialog = ref(null)
const closeButton = ref(null)
const total = computed(() => props.items.length)
const current = computed(() => props.items[props.index] ?? null)

function go(delta) {
  if (total.value < 2) return
  emit('update:index', (props.index + delta + total.value) % total.value)
}

function focusables() {
  return [...(dialog.value?.querySelectorAll('button:not([disabled])') ?? [])]
}

function onKey(event) {
  if (event.key === 'Escape') {
    event.preventDefault()
    emit('close')
  } else if (event.key === 'ArrowRight') {
    event.preventDefault()
    go(1)
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault()
    go(-1)
  } else if (event.key === 'Tab') {
    // Kunci fokus: Tab dari tombol terakhir kembali ke pertama, dan sebaliknya.
    const list = focusables()
    if (!list.length) return
    const first = list[0]
    const last = list[list.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    } else if (!dialog.value.contains(document.activeElement)) {
      event.preventDefault()
      first.focus()
    }
  }
}

// Geser di HP: lebih dari 50px ke kiri/kanan = pindah gambar.
let touchX = null
function onTouchStart(event) {
  touchX = event.touches[0]?.clientX ?? null
}
function onTouchEnd(event) {
  if (touchX === null) return
  const dx = (event.changedTouches[0]?.clientX ?? touchX) - touchX
  touchX = null
  if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1)
}

let previousOverflow = ''
onMounted(async () => {
  previousOverflow = document.documentElement.style.overflow
  document.documentElement.style.overflow = 'hidden'
  window.addEventListener('keydown', onKey)
  await nextTick()
  closeButton.value?.focus()
})

onBeforeUnmount(() => {
  document.documentElement.style.overflow = previousOverflow
  window.removeEventListener('keydown', onKey)
})
</script>

<template>
  <Teleport to="body">
    <div
      ref="dialog"
      class="lightbox"
      role="dialog"
      aria-modal="true"
      :aria-label="label"
      @click.self="emit('close')"
      @touchstart.passive="onTouchStart"
      @touchend="onTouchEnd"
    >
      <div class="bar">
        <span class="counter" aria-live="polite">{{ index + 1 }} / {{ total }}</span>
        <button
          ref="closeButton"
          type="button"
          class="btn close"
          aria-label="Tutup galeri"
          @click="emit('close')"
        >
          <AppIcon name="x" :size="20" />
        </button>
      </div>

      <figure v-if="current" class="stage" @click.self="emit('close')">
        <MediaImage
          :key="current.url"
          class="frame"
          :src="current.url"
          :alt="current.alt || ''"
          :tone="current.tone"
          fit="contain"
          eager
        />
        <figcaption v-if="current.caption">{{ current.caption }}</figcaption>
      </figure>

      <button
        v-if="total > 1"
        type="button"
        class="btn nav prev"
        aria-label="Gambar sebelumnya"
        @click="go(-1)"
      >
        <AppIcon name="arrowL" :size="20" />
      </button>
      <button
        v-if="total > 1"
        type="button"
        class="btn nav next"
        aria-label="Gambar berikutnya"
        @click="go(1)"
      >
        <AppIcon name="arrowR" :size="20" />
      </button>
    </div>
  </Teleport>
</template>

<style scoped>
.lightbox {
  position: fixed;
  inset: 0;
  z-index: var(--z-modal);
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  padding: calc(var(--space-4) + env(safe-area-inset-top, 0px))
    max(clamp(var(--space-3), 6vw, var(--space-8)), env(safe-area-inset-right, 0px)) var(--space-5)
    max(clamp(var(--space-3), 6vw, var(--space-8)), env(safe-area-inset-left, 0px));
  /* Gelap di kedua tema supaya fokus ke gambar. */
  background: var(--palette-dark);
  color: var(--palette-paper);
  animation: fade-in var(--duration-base) var(--ease-out);
}

.bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding-bottom: var(--space-3);
}

.counter {
  font-size: var(--text-sm);
  font-weight: var(--weight-bold);
  letter-spacing: 0.04em;
}

.stage {
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  gap: var(--space-3);
  min-height: 0;
  margin: 0;
}

.stage :deep(.media-image.frame) {
  position: relative;
  inset: auto;
  height: 100%;
  min-height: 0;
  border-radius: var(--radius-xl);
}

.stage :deep(.frame img) {
  background: transparent;
}

figcaption {
  max-width: 60ch;
  margin: 0 auto;
  text-align: center;
  font-size: var(--text-base);
  font-weight: var(--weight-semibold);
}

.btn {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 1.5px solid currentColor;
  border-radius: var(--radius-pill);
  background: transparent;
  color: inherit;
  cursor: pointer;
}

.btn:hover,
.btn:focus-visible {
  background: var(--palette-paper);
  color: var(--palette-dark);
  outline: none;
}

.nav {
  position: absolute;
  top: 50%;
  translate: 0 -50%;
  background: var(--palette-dark);
}

.prev {
  left: var(--space-3);
}

.next {
  right: var(--space-3);
}

@media (max-width: 640px) {
  .nav {
    top: auto;
    bottom: calc(var(--space-4) + env(safe-area-inset-bottom, 0px));
    translate: none;
  }

  .lightbox {
    padding-bottom: calc(var(--space-8) + var(--space-3) + env(safe-area-inset-bottom, 0px));
  }
}

@keyframes fade-in {
  from {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .lightbox {
    animation: none;
  }
}
</style>
