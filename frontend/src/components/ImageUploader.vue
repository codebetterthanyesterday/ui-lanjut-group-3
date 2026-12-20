<script setup>
import { computed, ref, watch } from 'vue'
import AppButton from './AppButton.vue'
import AppIcon from './AppIcon.vue'
import FormField from './FormField.vue'
import { useApi } from '@/composables/useApi'

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_BYTES = 2 * 1024 * 1024

const props = defineProps({
  endpoint: { type: String, default: '/admin/media' },
  modelValue: { type: Object, default: null },
  label: { type: String, default: 'Gambar sampul' },
  hint: { type: String, default: 'JPG, PNG, atau WebP maksimal 2 MB' },
  error: { type: String, default: '' },
})

const emit = defineEmits(['update:modelValue', 'uploaded', 'removed'])

const { post, del, loading } = useApi()

const fileInput = ref(null)
const dragging = ref(false)
const progress = ref(0)
const localError = ref('')
const altText = ref(props.modelValue?.alt_text ?? '')
const localPreviewUrl = ref('')

watch(
  () => props.modelValue,
  (next) => {
    if (next?.alt_text !== undefined) {
      altText.value = next.alt_text
    }
    if (!next) {
      localPreviewUrl.value = ''
    }
  },
  { deep: true },
)

const previewSrc = computed(() => localPreviewUrl.value || props.modelValue?.url || '')
const displayedError = computed(() => localError.value || props.error)

function validateFile(file) {
  if (!file) return 'Pilih berkas gambar terlebih dahulu.'
  if (!ALLOWED_TYPES.includes(file.type)) {
    return 'Format gambar harus JPG, PNG, atau WebP.'
  }
  if (file.size > MAX_BYTES) {
    return 'Ukuran gambar maksimal 2 MB.'
  }
  return ''
}

function validateAlt() {
  if (!altText.value.trim()) {
    return 'Teks alternatif (alt text) wajib diisi untuk aksesibilitas.'
  }
  return ''
}

function createPreviewUrl(file) {
  if (typeof URL.createObjectURL !== 'function') return ''
  try {
    return URL.createObjectURL(file)
  } catch {
    return ''
  }
}

async function handleFile(file) {
  localError.value = ''
  const fileErr = validateFile(file)
  if (fileErr) {
    localError.value = fileErr
    return
  }
  const altErr = validateAlt()
  if (altErr) {
    localError.value = altErr
    return
  }

  localPreviewUrl.value = createPreviewUrl(file)
  progress.value = 30

  const body = new FormData()
  body.append('file', file)
  body.append('alt_text', altText.value.trim())

  const timer = setInterval(() => {
    if (progress.value < 85) progress.value += 15
  }, 120)

  const response = await post(props.endpoint, body)
  clearInterval(timer)

  if (!response) {
    progress.value = 0
    localPreviewUrl.value = ''
    localError.value = 'Gagal mengunggah gambar. Coba lagi.'
    return
  }

  progress.value = 100
  const media = response.data ?? response
  localPreviewUrl.value = media.url ?? localPreviewUrl.value
  const value = {
    id: media.id,
    url: media.url,
    alt_text: media.alt_text ?? altText.value.trim(),
  }
  emit('update:modelValue', value)
  emit('uploaded', value)
}

function onFileChange(event) {
  const file = event.target.files?.[0]
  if (file) handleFile(file)
  event.target.value = ''
}

function onDrop(event) {
  dragging.value = false
  const file = event.dataTransfer?.files?.[0]
  if (file) handleFile(file)
}

function onAltInput() {
  if (localError.value && altText.value.trim()) {
    localError.value = ''
  }
  if (props.modelValue) {
    emit('update:modelValue', {
      ...props.modelValue,
      alt_text: altText.value,
    })
  }
}

async function removeImage() {
  const currentId = props.modelValue?.id
  if (currentId && props.endpoint === '/admin/media') {
    await del(`/admin/media/${currentId}`)
  }
  localPreviewUrl.value = ''
  progress.value = 0
  localError.value = ''
  emit('update:modelValue', null)
  emit('removed', currentId ?? null)
}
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
        :aria-invalid="invalid"
        :aria-describedby="describedBy"
        @input="onAltInput"
      />
    </FormField>

    <div
      class="dropzone"
      :class="{ dragging, hasPreview: Boolean(previewSrc) }"
      role="region"
      :aria-label="label"
      @dragover.prevent="dragging = true"
      @dragleave.prevent="dragging = false"
      @drop.prevent="onDrop"
    >
      <input
        ref="fileInput"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        class="sr-only"
        @change="onFileChange"
      />

      <div v-if="previewSrc" class="preview">
        <img :src="previewSrc" :alt="altText || label" />
        <div class="preview-actions">
          <AppButton type="button" size="sm" variant="soft" @click="fileInput?.click()">
            Ganti gambar
          </AppButton>
          <AppButton type="button" size="sm" variant="danger" @click="removeImage">
            Hapus
          </AppButton>
        </div>
      </div>

      <button v-else type="button" class="drop-trigger" @click="fileInput?.click()">
        <AppIcon name="upload" />
        <span class="drop-title">Tarik gambar ke sini atau klik untuk memilih</span>
        <span class="drop-hint">{{ hint }}</span>
      </button>

      <div
        v-if="loading || (progress > 0 && progress < 100)"
        class="progress-wrap"
        role="progressbar"
        :aria-valuenow="progress"
        aria-valuemin="0"
        aria-valuemax="100"
      >
        <div class="progress-bar" :style="{ width: `${progress}%` }" />
      </div>
    </div>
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
  justify-content: flex-end;
  gap: var(--space-2);
}

.progress-wrap {
  height: 6px;
  background: var(--color-surface-2);
}

.progress-bar {
  height: 100%;
  background: var(--color-primary);
  transition: width var(--duration-fast) var(--ease-out);
}
</style>
