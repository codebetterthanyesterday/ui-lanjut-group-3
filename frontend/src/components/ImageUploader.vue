<script setup>
/**
 * Isian satu gambar: unggah, ganti, lepas, dan teks alternatif.
 * - "Lepas" hanya mengosongkan isian. Berkas tetap ada di Media karena bisa dipakai di tempat lain.
 * - Teks alternatif milik gambar yang sudah tersimpan (punya id) langsung dikirim ke server
 *   saat kolomnya ditinggalkan.
 *
 * - Gambar bisa dipilih dari Media, dan diedit (crop, putar, dan lainnya) tanpa mengubah aslinya.
 *
 * v-model: { id, url, alt_text } | null
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import AppButton from './AppButton.vue'
import AppIcon from './AppIcon.vue'
import FormField from './FormField.vue'
import ImageEditor from '@/components/media/ImageEditor.vue'
import MediaPicker from '@/components/media/MediaPicker.vue'
import { apiFetch, apiUpload } from '@/composables/useApi'
import { useImageEdit } from '@/composables/useImageEdit'
import { fitForUpload } from '@/utils/imageCanvas'
import { IMAGE_TYPES, fileProblem, previewUrl, uploadMessage } from '@/utils/mediaFiles'
import { reportUpload } from '@/composables/usePendingUploads'
import { useTouch } from '@/composables/useTouch'

const touch = useTouch()
const props = defineProps({
  endpoint: { type: String, default: '/admin/media' },
  modelValue: { type: Object, default: null },
  label: { type: String, default: 'Gambar sampul' },
  hint: { type: String, default: 'JPG, PNG, atau WebP. Foto besar diperkecil otomatis.' },
  /** Rasio awal di editor, mis. 4 / 3. Null = bebas. */
  ratio: { type: Number, default: null },
  /** Tawarkan pilihan dari pustaka Media. */
  library: { type: Boolean, default: true },
  error: { type: String, default: '' },
})

const emit = defineEmits(['update:modelValue', 'uploaded', 'removed'])

const fileInput = ref(null)
const dragging = ref(false)
const uploading = ref(false)
reportUpload(uploading)
const progress = ref(0)
const localError = ref('')
const altStatus = ref('')
const altText = ref(props.modelValue?.alt_text ?? '')
const localPreviewUrl = ref('')
/** Berkas yang gagal terkirim, disimpan untuk "Coba lagi". */
const failedFile = ref(null)
let controller = null
let savedAlt = altText.value

watch(
  () => props.modelValue,
  (next, previous) => {
    if (next?.alt_text !== undefined) altText.value = next.alt_text ?? ''
    if (next?.id !== previous?.id) {
      savedAlt = altText.value
      altStatus.value = ''
    }
  },
)

const previewSrc = computed(() => localPreviewUrl.value || props.modelValue?.url || '')
const displayedError = computed(() => localError.value || props.error)

function setPreview(url) {
  if (localPreviewUrl.value) URL.revokeObjectURL?.(localPreviewUrl.value)
  localPreviewUrl.value = url
}

async function handleFile(file) {
  if (uploading.value) return
  failedFile.value = null
  localError.value = fileProblem(file)
  if (!localError.value && !altText.value.trim()) {
    localError.value = 'Teks alternatif (alt text) wajib diisi untuk aksesibilitas.'
  }
  if (localError.value) return

  setPreview(previewUrl(file))
  progress.value = 0
  uploading.value = true
  controller = new AbortController()

  const signal = controller.signal
  try {
    const body = new FormData()
    body.append('file', await fitForUpload(file))
    body.append('alt_text', altText.value.trim())
    const { data: media } = await apiUpload(props.endpoint, body, {
      signal,
      onProgress: (percent) => (progress.value = percent),
    })
    use(media)
  } catch (err) {
    if (err?.name !== 'AbortError') {
      localError.value = uploadMessage(err)
      // 422 berarti berkasnya sendiri ditolak, mengirim ulang tidak akan membantu.
      if (err.status !== 422) failedFile.value = file
    }
  } finally {
    setPreview('')
    uploading.value = false
    controller = null
  }
}

/** Pasang media baru; teks alternatif yang sudah diketik dipakai bila medianya belum punya. */
function use(media) {
  const value = { id: media.id, url: media.url, alt_text: media.alt_text || altText.value.trim() }
  localError.value = ''
  emit('update:modelValue', value)
  emit('uploaded', value)
}

const picking = ref(false)
const imageEdit = useImageEdit(props.endpoint, use)
const { editing, busy: editBusy, error: editError } = imageEdit
const editable = computed(
  () => Boolean(props.modelValue?.id) || /\/storage\/media\//.test(props.modelValue?.url ?? ''),
)

const opening = ref(false)

async function openEditor() {
  localError.value = ''
  opening.value = true
  try {
    await imageEdit.open({ ...props.modelValue, alt_text: altText.value.trim() })
  } catch (err) {
    localError.value = err.message
  } finally {
    opening.value = false
  }
}

function onFileChange(event) {
  const file = event.target.files?.[0]
  if (file) handleFile(file)
  event.target.value = ''
}

function onDragOver(event) {
  dragging.value = !uploading.value
  if (event.dataTransfer) event.dataTransfer.dropEffect = uploading.value ? 'none' : 'copy'
}

function onDrop(event) {
  dragging.value = false
  const file = event.dataTransfer?.files?.[0]
  if (file) handleFile(file)
}

function onAltInput() {
  altStatus.value = ''
  if (localError.value && altText.value.trim() && !failedFile.value) localError.value = ''
  if (props.modelValue) {
    emit('update:modelValue', { ...props.modelValue, alt_text: altText.value })
  }
}

async function saveAlt() {
  const id = props.modelValue?.id
  const text = altText.value.trim()
  if (!id || uploading.value || text === savedAlt.trim()) return
  if (!text) {
    localError.value = 'Teks alternatif (alt text) wajib diisi untuk aksesibilitas.'
    return
  }
  altStatus.value = 'Menyimpan teks alternatif…'
  try {
    await apiFetch(`${props.endpoint}/${id}`, { method: 'PATCH', body: { alt_text: text } })
    if (props.modelValue?.id !== id) return
    savedAlt = text
    altStatus.value = 'Teks alternatif tersimpan.'
  } catch (err) {
    altStatus.value = ''
    localError.value = `Teks alternatif belum tersimpan. ${err.message}`
  }
}

function cancelUpload() {
  controller?.abort()
}

function detach() {
  const currentId = props.modelValue?.id ?? null
  failedFile.value = null
  localError.value = ''
  emit('update:modelValue', null)
  emit('removed', currentId)
}

onBeforeUnmount(() => {
  controller?.abort()
  setPreview('')
})
</script>

<template>
  <div class="uploader">
    <FormField
      v-slot="{ id, invalid, describedBy }"
      label="Teks alternatif (alt text)"
      required
      hint="Wajib diisi sebelum mengunggah"
      :error="displayedError"
    >
      <input
        :id="id"
        v-model="altText"
        class="inp"
        type="text"
        placeholder="Contoh: Tangkapan layar halaman utama aplikasi"
        :disabled="uploading"
        :aria-invalid="invalid"
        :aria-describedby="describedBy"
        @input="onAltInput"
        @change="saveAlt"
      />
    </FormField>
    <p v-if="altStatus" class="alt-status" role="status">{{ altStatus }}</p>
    <AppButton
      v-if="failedFile && !uploading"
      class="aside"
      size="sm"
      variant="soft"
      icon="refresh"
      @click="handleFile(failedFile)"
    >
      Coba lagi
    </AppButton>

    <div
      class="dropzone"
      :class="{ dragging, hasPreview: Boolean(previewSrc) }"
      role="region"
      :aria-label="label"
      @dragover.prevent="onDragOver"
      @dragleave.prevent="dragging = false"
      @drop.prevent="onDrop"
    >
      <input
        ref="fileInput"
        type="file"
        :accept="IMAGE_TYPES.join(',')"
        class="sr-only"
        tabindex="-1"
        :aria-label="`Pilih berkas untuk ${label}`"
        :disabled="uploading"
        @change="onFileChange"
      />

      <div v-if="previewSrc" class="preview">
        <img :src="previewSrc" :alt="altText || label" />
        <div v-if="!uploading" class="preview-actions">
          <AppButton
            v-if="editable"
            size="sm"
            variant="soft"
            icon="crop"
            :loading="opening"
            @click="openEditor"
          >
            Edit
          </AppButton>
          <AppButton type="button" size="sm" variant="soft" @click="fileInput?.click()">
            Ganti gambar
          </AppButton>
          <AppButton
            type="button"
            size="sm"
            variant="ghost"
            title="Berkas tetap tersimpan di Media"
            @click="detach"
          >
            Lepas
          </AppButton>
        </div>
      </div>

      <button v-else type="button" class="drop-trigger" @click="fileInput?.click()">
        <AppIcon name="upload" />
        <span class="drop-title">{{
          touch ? 'Ketuk untuk memilih gambar' : 'Tarik gambar ke sini atau klik untuk memilih'
        }}</span>
        <span class="drop-hint">{{ hint }}</span>
      </button>

      <div v-if="uploading" class="uploading">
        <progress :value="progress" max="100" aria-label="Progres unggahan"></progress>
        <span>{{ progress < 100 ? `${progress}%` : 'Memproses…' }}</span>
        <AppButton size="sm" variant="ghost" @click="cancelUpload">Batal</AppButton>
      </div>
    </div>
    <AppButton
      v-if="library && !uploading"
      class="aside"
      size="sm"
      variant="ghost"
      icon="image"
      @click="picking = true"
    >
      Pilih dari Media
    </AppButton>
    <MediaPicker
      v-if="library"
      :open="picking"
      :endpoint="endpoint"
      :exclude="modelValue?.id ? [modelValue.id] : []"
      @select="use"
      @close="picking = false"
    />
    <ImageEditor
      :open="Boolean(editing)"
      :media="editing"
      :endpoint="endpoint"
      :ratio="ratio"
      :busy="editBusy"
      :error="editError"
      @close="imageEdit.close"
      @save="imageEdit.save"
    />
  </div>
</template>

<style scoped>
.uploader {
  display: grid;
  gap: var(--space-3);
}

.dropzone {
  position: relative;
  border: 2px dashed var(--color-line-strong);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
  overflow: hidden;
  transition:
    border-color var(--duration-fast) var(--ease-out),
    background-color var(--duration-fast) var(--ease-out);
}

.dropzone.dragging {
  border-color: var(--color-ink);
  background: color-mix(in srgb, var(--color-accent-lime) 25%, var(--color-surface));
}

.drop-trigger {
  width: 100%;
  min-height: 150px;
  padding: var(--space-5);
  display: grid;
  place-items: center;
  gap: var(--space-2);
  background: transparent;
  border: 0;
  color: var(--color-ink);
  cursor: pointer;
  text-align: center;
}

.drop-title {
  font-weight: var(--weight-bold);
  font-size: var(--text-base);
}

.drop-hint {
  color: var(--color-muted);
  font-size: var(--text-xs);
}

.preview {
  display: grid;
  gap: var(--space-3);
  padding: var(--space-3);
}

.preview img {
  width: 100%;
  max-height: 240px;
  object-fit: cover;
  border-radius: var(--radius-lg);
}

.preview-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--space-2);
}

.uploading {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: 0 var(--space-3) var(--space-3);
  font-size: var(--text-sm);
}

.uploading progress {
  flex: 1;
  min-width: 0;
  accent-color: var(--color-primary);
}

.alt-status {
  color: var(--color-muted);
  font-size: var(--text-xs);
}

.aside {
  justify-self: start;
}
</style>
