<script setup>
/**
 * Pratinjau langsung di editor CMS (E9-13, Modul 6).
 * Halaman publik asli dimuat di iframe dengan ?preview. Setiap perubahan form dikirim
 * lewat postMessage (origin sama) tanpa disimpan, jadi pratinjau berubah saat mengetik.
 * Ukuran HP/desktop dan tema terang/gelap hanya berlaku di dalam iframe.
 * Klik teks di pratinjau (E9-19) memancarkan focus-field { key, path } ke editor.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import { apiFetch } from '@/composables/useApi'
import {
  PREVIEW_FOCUS,
  PREVIEW_MESSAGE,
  PREVIEW_READY,
  PREVIEW_THEME,
} from '@/composables/usePageContent'
import { PAGE_KEYS } from '@/content'
import { useTheme } from '@/composables/useTheme'
import { clone } from '@/content/diff'

const props = defineProps({
  pageKey: { type: String, required: true },
  route: { type: String, default: '' },
  /** Isian form editor (belum disimpan). */
  content: { type: Object, required: true },
})
const emit = defineEmits(['close', 'focus-field'])

const DEVICES = {
  mobile: { width: 390, label: 'HP', icon: 'phone' },
  desktop: { width: 1280, label: 'Desktop', icon: 'monitor' },
}

const router = useRouter()
const { resolvedTheme } = useTheme()
const device = ref('mobile')
const theme = ref(resolvedTheme.value)
const frame = ref(null)
const stage = ref(null)
const stageSize = ref({ width: 0, height: 0 })
const sample = ref(null)
const ready = ref(false)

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

const scale = computed(() => {
  const { width } = DEVICES[device.value]
  if (!stageSize.value.width) return 1
  return Math.min(1, stageSize.value.width / width)
})

const frameStyle = computed(() => ({
  width: `${DEVICES[device.value].width}px`,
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
      emit('focus-field', { key, path })
    }
    return
  }
  if (type !== PREVIEW_READY) return
  ready.value = true
  sendTheme()
  sendContent()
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
  window.removeEventListener('message', onMessage)
  observer?.disconnect()
  cancelAnimationFrame(pending)
})
</script>

<template>
  <div class="preview">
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
        type="button"
        class="icon"
        :aria-label="theme === 'dark' ? 'Pratinjau tema terang' : 'Pratinjau tema gelap'"
        :title="theme === 'dark' ? 'Tema terang' : 'Tema gelap'"
        @click="theme = theme === 'dark' ? 'light' : 'dark'"
      >
        <AppIcon :name="theme === 'dark' ? 'sun' : 'moon'" :size="16" />
      </button>
      <button type="button" class="icon close" aria-label="Tutup pratinjau" @click="$emit('close')">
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
      Klik teks di pratinjau untuk langsung ke isiannya. Perubahan belum disimpan dan belum dilihat
      pengunjung.
    </p>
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

.tools {
  display: flex;
  align-items: center;
  gap: var(--space-2);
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
