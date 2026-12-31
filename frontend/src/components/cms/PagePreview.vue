<script setup>
/**
 * Pratinjau langsung di editor CMS (E9-13, Modul 6).
 * Halaman publik asli dimuat di iframe dengan ?preview. Setiap perubahan form dikirim
 * lewat postMessage (origin sama) tanpa disimpan, jadi pratinjau berubah saat mengetik.
 * Ukuran HP/desktop dan tema terang/gelap hanya berlaku di dalam iframe.
 * Klik teks di pratinjau (E9-19) memancarkan focus-field { key, path } ke editor.
 * Layar penuh (E9-23): overlay CSS di dalam aplikasi (bukan Fullscreen API) supaya juga jalan
 * di HP/iOS. Iframe tidak dipindah, jadi isi pratinjau tidak dimuat ulang.
 * Di layar lebar, layar penuh langsung memakai ukuran Desktop selebar layar; ukuran
 * sebelumnya kembali saat keluar.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import { apiFetch } from '@/composables/useApi'
import { useDialogFocus } from '@/composables/useDialogFocus'
import {
  PREVIEW_ESCAPE,
  PREVIEW_FOCUS,
  PREVIEW_MESSAGE,
  PREVIEW_READY,
  PREVIEW_THEME,
} from '@/composables/usePageContent'
import { PAGE_KEYS } from '@/content'
import { useTheme } from '@/composables/useTheme'
import { useTouch } from '@/composables/useTouch'
import { clone } from '@/content/diff'

const props = defineProps({
  pageKey: { type: String, required: true },
  route: { type: String, default: '' },
  /** Isian form editor (belum disimpan). */
  content: { type: Object, required: true },
})
const emit = defineEmits(['close', 'focus-field', 'fullscreen'])

const DEVICES = {
  mobile: { width: 390, label: 'HP', icon: 'phone' },
  desktop: { width: 1280, label: 'Desktop', icon: 'monitor' },
}

const router = useRouter()
const touch = useTouch()
const { resolvedTheme } = useTheme()
const device = ref('mobile')
const theme = ref(resolvedTheme.value)
const frame = ref(null)
const stage = ref(null)
const stageSize = ref({ width: 0, height: 0 })
const sample = ref(null)
const ready = ref(false)
const fullscreen = ref(false)
const fullscreenButton = ref(null)

// Halaman detail butuh slug: pakai anggota/karya pertama, atau slug contoh bila kosong.
const SAMPLE_SOURCES = {
  'member-detail': { api: '/members', base: '/team' },
  'project-detail': { api: '/projects', base: '/projects' },
}

const src = computed(() => {
  let path = '/'
  const detail = SAMPLE_SOURCES[props.pageKey]
  if (detail) path = `${detail.base}/${sample.value ?? 'contoh'}`
  else if (props.pageKey === 'not-found') path = '/halaman-yang-tidak-ada'
  else if (props.route) path = router.resolve({ name: props.route }).path
  return `${path}?preview`
})

// Desktop minimal 1280px (diperkecil bila panel sempit), tetapi mengikuti layar yang lebih lebar.
const frameWidth = computed(() => {
  const { width } = DEVICES[device.value]
  return device.value === 'desktop' ? Math.max(width, stageSize.value.width) : width
})

const scale = computed(() => {
  if (!stageSize.value.width) return 1
  return Math.min(1, stageSize.value.width / frameWidth.value)
})

const frameStyle = computed(() => ({
  width: `${frameWidth.value}px`,
  height: `${stageSize.value.height / scale.value}px`,
  transform: `scale(${scale.value})`,
}))

// ---- Kirim pesan ke iframe ----
function post(message) {
  frame.value?.contentWindow?.postMessage(message, window.location.origin)
}

let pending = 0
function sendContent() {
  if (!ready.value || pending) return
  // Kumpulkan ketikan beruntun menjadi satu pesan per frame layar.
  pending = requestAnimationFrame(() => {
    pending = 0
    post({ type: PREVIEW_MESSAGE, key: props.pageKey, content: clone(props.content) })
  })
}

function sendTheme() {
  if (ready.value) post({ type: PREVIEW_THEME, theme: theme.value })
}

function onMessage(event) {
  if (event.origin !== window.location.origin) return
  if (event.source !== frame.value?.contentWindow) return
  const { type, key, path } = event.data ?? {}
  if (type === PREVIEW_FOCUS) {
    if (PAGE_KEYS.includes(key) && typeof path === 'string' && /^[\w.]+$/.test(path)) {
      // Dari layar penuh: kembali ke editor dulu supaya isiannya terlihat.
      if (fullscreen.value) setFullscreen(false, { restoreFocus: false })
      emit('focus-field', { key, path })
    }
    return
  }
  // Fokus ada di dalam iframe, jadi keydown tidak sampai ke jendela editor.
  if (type === PREVIEW_ESCAPE) {
    setFullscreen(false)
    return
  }
  if (type !== PREVIEW_READY) return
  ready.value = true
  sendTheme()
  sendContent()
}

// ---- Layar penuh (E9-23) ----
const WIDE = '(min-width: 1200px)'
// Tab berputar di dalam layar penuh, tidak ke editor yang tertutup di belakangnya.
const overlay = ref(null)
const { focusFirst, focusLast } = useDialogFocus(overlay)
let previousOverflow = ''
let previousDevice = 'mobile'

function onFullscreenKey(event) {
  if (event.key !== 'Escape') return
  event.stopPropagation()
  setFullscreen(false)
}

async function setFullscreen(on, { restoreFocus = true } = {}) {
  if (fullscreen.value === on) return
  fullscreen.value = on
  // Induk perlu tahu: wadah pratinjau (sticky) membuat stacking context sendiri.
  emit('fullscreen', on)
  const root = document.documentElement
  if (on) {
    previousOverflow = root.style.overflow
    root.style.overflow = 'hidden'
    previousDevice = device.value
    if (window.matchMedia?.(WIDE).matches) device.value = 'desktop'
    window.addEventListener('keydown', onFullscreenKey, true)
  } else {
    root.style.overflow = previousOverflow
    device.value = previousDevice
    window.removeEventListener('keydown', onFullscreenKey, true)
  }
  if (on || restoreFocus) {
    // Tombol yang sama berganti peran (Layar penuh <-> Keluar layar penuh): fokus tetap di sana.
    await nextTick()
    fullscreenButton.value?.focus()
  }
}

watch(() => props.content, sendContent, { deep: true })
watch(theme, sendTheme)
// Ganti alamat iframe = halaman dimuat ulang; tunggu sinyal siap berikutnya.
watch(src, () => (ready.value = false))

let observer = null
onMounted(async () => {
  window.addEventListener('message', onMessage)
  observer = new ResizeObserver(([entry]) => {
    stageSize.value = { width: entry.contentRect.width, height: entry.contentRect.height }
  })
  if (stage.value) observer.observe(stage.value)

  const detail = SAMPLE_SOURCES[props.pageKey]
  if (detail) {
    try {
      const payload = await apiFetch(detail.api)
      sample.value = payload?.data?.[0]?.slug ?? null
    } catch {
      sample.value = null
    }
  }
})

onBeforeUnmount(() => {
  setFullscreen(false, { restoreFocus: false })
  window.removeEventListener('message', onMessage)
  observer?.disconnect()
  cancelAnimationFrame(pending)
})
</script>

<template>
  <div
    ref="overlay"
    class="preview"
    :class="{ fullscreen }"
    :role="fullscreen ? 'dialog' : undefined"
    :aria-modal="fullscreen ? 'true' : undefined"
    :aria-label="fullscreen ? 'Pratinjau layar penuh' : undefined"
  >
    <span v-if="fullscreen" class="sr-only" tabindex="0" data-focus-guard @focus="focusLast"></span>
    <div class="tools">
      <b>Pratinjau</b>
      <div class="seg" role="group" aria-label="Ukuran layar pratinjau">
        <button
          v-for="(item, name) in DEVICES"
          :key="name"
          type="button"
          :aria-pressed="device === name"
          :title="item.label"
          @click="device = name"
        >
          <AppIcon :name="item.icon" :size="16" />
          <span>{{ item.label }}</span>
        </button>
      </div>
      <button
        ref="fullscreenButton"
        type="button"
        class="icon full"
        :aria-pressed="fullscreen"
        :aria-label="fullscreen ? 'Keluar layar penuh' : 'Layar penuh'"
        :title="fullscreen ? 'Keluar layar penuh (Esc)' : 'Layar penuh'"
        @click="setFullscreen(!fullscreen)"
      >
        <AppIcon :name="fullscreen ? 'collapse' : 'expand'" :size="16" />
      </button>
      <button
        type="button"
        class="icon"
        :aria-label="theme === 'dark' ? 'Pratinjau tema terang' : 'Pratinjau tema gelap'"
        :title="theme === 'dark' ? 'Tema terang' : 'Tema gelap'"
        @click="theme = theme === 'dark' ? 'light' : 'dark'"
      >
        <AppIcon :name="theme === 'dark' ? 'sun' : 'moon'" :size="16" />
      </button>
      <button
        v-if="!fullscreen"
        type="button"
        class="icon close"
        aria-label="Tutup pratinjau"
        @click="$emit('close')"
      >
        <AppIcon name="x" :size="16" />
      </button>
    </div>

    <div ref="stage" class="stage" :class="device">
      <iframe
        ref="frame"
        :key="src"
        :src="src"
        :style="frameStyle"
        :title="`Pratinjau halaman ${pageKey}`"
        @load="sendTheme"
      ></iframe>
    </div>
    <p class="note">
      <template v-if="fullscreen && !touch">Tekan Esc untuk kembali ke editor. </template>
      {{ touch ? 'Ketuk' : 'Klik' }} teks di pratinjau untuk langsung ke isiannya. Perubahan belum
      disimpan dan belum dilihat pengunjung.
    </p>
    <span
      v-if="fullscreen"
      class="sr-only"
      tabindex="0"
      data-focus-guard
      @focus="focusFirst"
    ></span>
  </div>
</template>

<style scoped>
.preview {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  gap: var(--space-2);
  height: 100%;
  min-height: 0;
}

.preview.fullscreen {
  position: fixed;
  inset: 0;
  z-index: var(--z-modal);
  height: auto;
  padding: calc(var(--space-3) + env(safe-area-inset-top, 0px))
    calc(var(--space-4) + env(safe-area-inset-right, 0px))
    calc(var(--space-4) + env(safe-area-inset-bottom, 0px))
    calc(var(--space-4) + env(safe-area-inset-left, 0px));
  background: var(--color-bg);
}

.icon.full[aria-pressed='true'] {
  background: var(--color-ink);
  border-color: var(--color-ink);
  color: var(--color-bg);
}

.tools {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
  container-type: inline-size;
}

/* Panel pratinjau sempit (mis. layar 1280 dengan sidebar): label HP/Desktop disembunyikan
   secara visual (tetap terbaca pembaca layar) supaya semua tombol muat dalam satu baris. */
@container (max-width: 380px) {
  .seg span {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
}

.tools b {
  margin-right: auto;
  font-weight: var(--weight-bold);
}

.seg {
  display: flex;
  padding: 3px;
  border-radius: var(--radius-pill, 999px);
  border: 1px solid var(--color-line-strong);
}

.seg button,
.icon {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border: 0;
  border-radius: var(--radius-pill, 999px);
  background: none;
  color: var(--color-ink);
  font: inherit;
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
  cursor: pointer;
}

.seg button[aria-pressed='true'] {
  background: var(--color-ink);
  color: var(--color-bg);
}

.icon {
  padding: 8px;
  border: 1px solid var(--color-line-strong);
}

@media (pointer: coarse) {
  .seg button {
    min-height: 36px;
    padding-inline: 13px;
  }

  .icon {
    justify-content: center;
    width: 44px;
    height: 44px;
  }
}

.stage {
  position: relative;
  overflow: hidden;
  border-radius: var(--radius-xl);
  border: 1.5px solid var(--color-line-strong);
  background: var(--color-surface);
}

.stage.mobile {
  display: flex;
  justify-content: center;
}

iframe {
  display: block;
  border: 0;
  transform-origin: top left;
  background: var(--color-bg);
}

.stage.mobile iframe {
  transform-origin: top center;
  flex: none;
}

.note {
  color: var(--color-muted);
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
}
</style>
