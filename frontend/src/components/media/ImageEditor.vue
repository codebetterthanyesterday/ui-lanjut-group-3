<script setup>
/**
 * Editor gambar: crop, zoom, putar, balik, kecerahan, dan kontras. Semua dikerjakan di browser;
 * hasilnya diserahkan sebagai File lewat `save` dan induk yang mengunggahnya.
 *
 * Props: open, media ({ id, original_name, mime_type }), endpoint, ratio (rasio awal),
 *        replaceable (tampilkan "Ganti gambar asli"), busy, error (dari unggahan induk)
 * Emit : close, save({ file, replace })
 */
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppModal from '@/components/AppModal.vue'
import FormLock from '@/components/FormLock.vue'
import { apiFetch } from '@/composables/useApi'
import { isEqual } from '@/content/diff'
import { largestCrop, moveCrop, resizeCrop, zoomCrop, zoomOf } from '@/utils/cropGeometry'
import { canvasToFile, decodeImage, orient, renderEdit } from '@/utils/imageCanvas'

const MAX_ZOOM = 4
const RATIOS = [
  { label: 'Bebas', value: null },
  { label: '1:1', value: 1, hint: 'Foto, logo, avatar' },
  { label: '4:3', value: 4 / 3, hint: 'Sampul dan galeri' },
  { label: '16:9', value: 16 / 9, hint: 'Hero dan gambar berbagi' },
  { label: '3:4', value: 3 / 4, hint: 'Potret' },
]
const CORNERS = [
  { key: 'nw', label: 'Sudut kiri atas' },
  { key: 'ne', label: 'Sudut kanan atas' },
  { key: 'sw', label: 'Sudut kiri bawah' },
  { key: 'se', label: 'Sudut kanan bawah' },
]

const props = defineProps({
  open: { type: Boolean, default: false },
  media: { type: Object, default: null },
  endpoint: { type: String, required: true },
  ratio: { type: Number, default: null },
  replaceable: { type: Boolean, default: false },
  busy: { type: Boolean, default: false },
  error: { type: String, default: '' },
})
const emit = defineEmits(['close', 'save'])

const stage = ref(null)
const frame = ref(null)
const state = ref('loading') // loading | ready | error
const rendering = ref(false)
const localError = ref('')
const crop = ref({ x: 0, y: 0, w: 1, h: 1 })
const size = ref({ width: 1, height: 1 })
const edit = reactive({
  ratio: null,
  rotation: 0,
  flipX: false,
  flipY: false,
  brightness: 1,
  contrast: 1,
})
let bitmap = null
let version = 0

const working = computed(() => props.busy || rendering.value)
/** Tombol simpan yang ditekan: 'replace' atau 'copy'. */
const pressed = ref('')
const initialEdit = () => ({
  ratio: props.ratio,
  rotation: 0,
  flipX: false,
  flipY: false,
  brightness: 1,
  contrast: 1,
})
const pristine = computed(
  () =>
    isEqual({ ...edit }, initialEdit()) &&
    isEqual(crop.value, largestCrop(size.value.width, size.value.height, props.ratio)),
)
/** Tidak ada yang diubah dan seluruh gambar terpakai, jadi mengganti tidak ada gunanya. */
const untouched = computed(
  () => pristine.value && crop.value.w === size.value.width && crop.value.h === size.value.height,
)
const zoom = computed(() => zoomOf(crop.value, size.value.width, size.value.height))
const filter = computed(() => `brightness(${edit.brightness}) contrast(${edit.contrast})`)
const cropStyle = computed(() => {
  const { width, height } = size.value
  const percent = (value, total) => `${(value / total) * 100}%`
  return {
    left: percent(crop.value.x, width),
    top: percent(crop.value.y, height),
    width: percent(crop.value.w, width),
    height: percent(crop.value.h, height),
  }
})
const outputSize = computed(() => `${Math.round(crop.value.w)} × ${Math.round(crop.value.h)} px`)

function release() {
  bitmap?.close?.()
  bitmap = null
}

async function load() {
  const current = ++version
  release()
  state.value = 'loading'
  localError.value = ''
  try {
    const blob = await apiFetch(`${props.endpoint}/${props.media.id}/file`, { as: 'blob' })
    const decoded = await decodeImage(blob)
    if (current !== version) return decoded.close?.()
    bitmap = decoded
    state.value = 'ready'
    reset()
  } catch {
    if (current === version) state.value = 'error'
  }
}

watch(
  () => props.open,
  (open) => {
    if (open) load()
    else {
      version++
      release()
    }
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  version++
  release()
})

/** Gambar ulang panggung setelah diputar atau dibalik. */
async function draw() {
  await nextTick()
  if (!bitmap || !stage.value) return
  const canvas = orient(bitmap, edit, 1400)
  stage.value.width = canvas.width
  stage.value.height = canvas.height
  stage.value.getContext('2d').drawImage(canvas, 0, 0)
}

function fitCrop() {
  const sideways = edit.rotation % 180 !== 0
  size.value = {
    width: sideways ? bitmap.height : bitmap.width,
    height: sideways ? bitmap.width : bitmap.height,
  }
  crop.value = largestCrop(size.value.width, size.value.height, edit.ratio)
}

function reset() {
  Object.assign(edit, initialEdit())
  fitCrop()
  draw()
}

function setRatio(ratio) {
  edit.ratio = ratio
  crop.value = largestCrop(size.value.width, size.value.height, ratio)
}

function rotate(delta) {
  edit.rotation = (edit.rotation + delta + 360) % 360
  // Balik mengikuti arah layar, jadi sumbunya bertukar saat gambar diputar seperempat.
  ;[edit.flipX, edit.flipY] = [edit.flipY, edit.flipX]
  fitCrop()
  draw()
}

function flip(axis) {
  edit[axis] = !edit[axis]
  draw()
}

function setZoom(value) {
  crop.value = zoomCrop(crop.value, value, size.value.width, size.value.height)
}

function change(corner, dx, dy, from = crop.value) {
  const { width, height } = size.value
  const min = Math.max(1, Math.min(32, width, height))
  crop.value = corner
    ? resizeCrop(from, corner, dx, dy, width, height, { ratio: edit.ratio, min })
    : moveCrop(from, dx, dy, width, height)
}

let drag = null
function startDrag(event, corner = '') {
  if (working.value) return
  const box = frame.value.getBoundingClientRect()
  drag = {
    corner,
    x: event.clientX,
    y: event.clientY,
    from: crop.value,
    scale: size.value.width / box.width,
  }
  event.currentTarget.setPointerCapture?.(event.pointerId)
}
function onDrag(event) {
  if (!drag) return
  change(
    drag.corner,
    (event.clientX - drag.x) * drag.scale,
    (event.clientY - drag.y) * drag.scale,
    drag.from,
  )
}
function endDrag() {
  drag = null
}

const ARROWS = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}
function onKey(event, corner = '') {
  const arrow = ARROWS[event.key]
  if (!arrow || working.value) return
  event.preventDefault()
  const step = (Math.max(size.value.width, size.value.height) / 100) * (event.shiftKey ? 5 : 1)
  change(corner, arrow[0] * step, arrow[1] * step)
}

async function save(replace) {
  if (working.value || !bitmap) return
  pressed.value = replace ? 'replace' : 'copy'
  rendering.value = true
  localError.value = ''
  try {
    const canvas = renderEdit(bitmap, { ...edit, crop: crop.value })
    const file = await canvasToFile(
      canvas,
      replace ? props.media.original_name : withSuffix(props.media.original_name),
      props.media.mime_type,
    )
    emit('save', { file, replace })
  } catch (err) {
    localError.value = err.message
  } finally {
    rendering.value = false
  }
}

function withSuffix(name = 'gambar') {
  return name.replace(/(\.[^.]+)?$/, '-edit$1')
}

function close() {
  if (!working.value) emit('close')
}
</script>

<template>
  <AppModal :open="open" title="Edit gambar" wide :busy="working" @close="close">
    <div class="editor">
      <p v-if="state === 'loading'" class="note" role="status">Memuat gambar…</p>
      <div v-else-if="state === 'error'" class="note" role="alert">
        <p>Gambar gagal dibuka.</p>
        <AppButton size="sm" variant="soft" icon="refresh" @click="load">Coba lagi</AppButton>
      </div>

      <FormLock v-else :locked="working">
        <div class="stage">
          <div ref="frame" class="frame">
            <canvas ref="stage" :style="{ filter }" aria-hidden="true"></canvas>
            <div
              class="crop"
              :style="cropStyle"
              role="group"
              tabindex="0"
              aria-label="Bidang crop. Geser dengan tombol panah, Shift untuk langkah besar."
              @pointerdown.prevent="startDrag($event)"
              @pointermove="onDrag"
              @pointerup="endDrag"
              @pointercancel="endDrag"
              @keydown.self="onKey"
            >
              <button
                v-for="corner in CORNERS"
                :key="corner.key"
                type="button"
                class="handle"
                :class="corner.key"
                :aria-label="`${corner.label}. Ubah ukuran dengan tombol panah.`"
                @pointerdown.stop.prevent="startDrag($event, corner.key)"
                @pointermove.stop="onDrag"
                @pointerup.stop="endDrag"
                @pointercancel.stop="endDrag"
                @keydown="onKey($event, corner.key)"
              ></button>
            </div>
          </div>
        </div>

        <div class="tools">
          <div class="ratios" role="group" aria-label="Rasio crop">
            <button
              v-for="option in RATIOS"
              :key="option.label"
              type="button"
              class="chip"
              :class="{ on: edit.ratio === option.value }"
              :aria-pressed="edit.ratio === option.value"
              :title="option.hint"
              @click="setRatio(option.value)"
            >
              {{ option.label }}
            </button>
          </div>

          <div class="turns" role="group" aria-label="Putar dan balik">
            <button type="button" class="iconbtn" aria-label="Putar ke kiri" @click="rotate(-90)">
              <AppIcon name="rotateL" />
            </button>
            <button type="button" class="iconbtn" aria-label="Putar ke kanan" @click="rotate(90)">
              <AppIcon name="rotateR" />
            </button>
            <button
              type="button"
              class="iconbtn"
              aria-label="Balik mendatar"
              :aria-pressed="edit.flipX"
              @click="flip('flipX')"
            >
              <AppIcon name="flipH" />
            </button>
            <button
              type="button"
              class="iconbtn"
              aria-label="Balik tegak"
              :aria-pressed="edit.flipY"
              @click="flip('flipY')"
            >
              <AppIcon name="flipV" />
            </button>
          </div>

          <label class="slider">
            <span>Zoom</span>
            <input
              type="range"
              min="1"
              :max="MAX_ZOOM"
              step="0.05"
              :value="zoom"
              @input="setZoom(Number($event.target.value))"
            />
          </label>
          <label class="slider">
            <span>Kecerahan</span>
            <input v-model.number="edit.brightness" type="range" min="0.5" max="1.5" step="0.05" />
          </label>
          <label class="slider">
            <span>Kontras</span>
            <input v-model.number="edit.contrast" type="range" min="0.5" max="1.5" step="0.05" />
          </label>
          <div class="summary">
            <span>Hasil {{ outputSize }}</span>
            <AppButton
              size="sm"
              variant="ghost"
              :disabled="working || pristine"
              :disabled-reason="working ? '' : 'Belum ada yang diubah.'"
              @click="reset"
              >Atur ulang</AppButton
            >
          </div>
        </div>
      </FormLock>

      <p v-if="localError || error" class="err" role="alert">{{ localError || error }}</p>
    </div>

    <template #footer>
      <AppButton variant="ghost" :disabled="working" @click="close">Batal</AppButton>
      <AppButton
        v-if="replaceable"
        variant="soft"
        :loading="working && pressed === 'replace'"
        :disabled="working || state !== 'ready' || untouched"
        :disabled-reason="state === 'ready' ? 'Belum ada yang diubah pada gambar ini.' : ''"
        @click="save(true)"
      >
        Ganti gambar asli
      </AppButton>
      <AppButton
        icon="check"
        :loading="working && pressed === 'copy'"
        :disabled="working || state !== 'ready'"
        @click="save(false)"
      >
        Simpan sebagai salinan
      </AppButton>
    </template>
  </AppModal>
</template>

<style scoped>
.editor {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 260px;
  gap: var(--space-5);
  padding: var(--space-4) var(--space-5) 0;
}

.note,
.err {
  grid-column: 1 / -1;
}

.note {
  display: grid;
  gap: var(--space-3);
  place-items: center;
  align-content: center;
  min-height: 240px;
  color: var(--color-muted);
}

.err {
  color: var(--color-danger);
}

.stage {
  display: grid;
  place-items: center;
  min-width: 0;
  padding: var(--space-3);
  border-radius: var(--radius-lg);
  background: var(--color-surface-2);
}

.frame {
  position: relative;
  overflow: hidden;
  line-height: 0;
}

.frame canvas {
  max-width: 100%;
  max-height: 52vh;
}

.crop {
  position: absolute;
  outline: 2px solid var(--palette-white);
  /* Bayangan raksasa menggelapkan bagian yang akan dibuang. */
  box-shadow: 0 0 0 100vmax rgb(0 0 0 / 0.55);
  cursor: move;
  touch-action: none;
}

.crop:focus-visible {
  outline: 3px solid var(--color-accent-lime);
}

/* Bidang sentuh 32px; yang terlihat hanya titik di sudut. */
.handle {
  position: absolute;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  background: transparent;
  touch-action: none;
}

.handle::after {
  content: '';
  position: absolute;
  width: 14px;
  height: 14px;
  border: 2px solid var(--palette-dark);
  border-radius: 50%;
  background: var(--palette-white);
}

.handle:focus-visible::after {
  background: var(--color-accent-lime);
}

.handle.nw {
  top: 0;
  left: 0;
  cursor: nwse-resize;
}

.handle.nw::after {
  top: 0;
  left: 0;
}

.handle.ne {
  top: 0;
  right: 0;
  cursor: nesw-resize;
}

.handle.ne::after {
  top: 0;
  right: 0;
}

.handle.sw {
  bottom: 0;
  left: 0;
  cursor: nesw-resize;
}

.handle.sw::after {
  bottom: 0;
  left: 0;
}

.handle.se {
  right: 0;
  bottom: 0;
  cursor: nwse-resize;
}

.handle.se::after {
  right: 0;
  bottom: 0;
}

.tools {
  display: grid;
  gap: var(--space-4);
  align-content: start;
}

.ratios,
.turns {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.chip {
  min-height: 36px;
  padding: 0 var(--space-3);
  border: 1px solid var(--color-line-strong);
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-ink);
  font-weight: var(--weight-semibold);
}

.chip.on {
  border-color: var(--color-primary);
  background: var(--color-primary);
  color: var(--color-on-primary);
}

.iconbtn[aria-pressed='true'] {
  background: var(--color-primary);
  color: var(--color-on-primary);
}

.slider {
  display: grid;
  gap: var(--space-1);
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
}

.slider input {
  width: 100%;
  accent-color: var(--color-primary);
}

.summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  color: var(--color-muted);
  font-size: var(--text-sm);
}

@media (max-width: 760px) {
  .editor {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-4);
  }

  .frame canvas {
    max-height: 38vh;
  }
}
</style>
