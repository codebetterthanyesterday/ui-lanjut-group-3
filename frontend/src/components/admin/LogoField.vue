<script setup>
/**
 * Isian logo ringkas untuk satu baris pengalaman (E10-06).
 * ImageUploader (E4-04) terlalu besar untuk baris repeater, jadi komponen ini membuat
 * pembungkus kecil sendiri tanpa mengubah ImageUploader: pratinjau OrgLogo, tombol unggah,
 * dan lepas. Alt teks logo = nama organisasi. Unggah lewat POST /admin/media yang sama.
 *
 * v-model: { id, url, alt } | null
 */
import { ref } from 'vue'
import ImageEditor from '@/components/media/ImageEditor.vue'
import MediaPicker from '@/components/media/MediaPicker.vue'
import { useImageEdit } from '@/composables/useImageEdit'
import { fitForUpload } from '@/utils/imageCanvas'
import AppButton from '@/components/AppButton.vue'
import OrgLogo from '@/components/OrgLogo.vue'
import { reportUpload } from '@/composables/usePendingUploads'
import { apiUpload } from '@/composables/useApi'
import { IMAGE_TYPES, fileProblem, uploadMessage } from '@/utils/mediaFiles'

const props = defineProps({
  endpoint: { type: String, default: '/admin/media' },
  org: { type: String, default: '' },
  tone: { type: String, default: 'blue' },
  error: { type: String, default: '' },
  /** Dipakai ulang untuk ikon kategori (E10-07). */
  label: { type: String, default: 'Logo organisasi' },
  noun: { type: String, default: 'logo' },
  /** Pratinjau bulat (avatar, E10-08). */
  round: { type: Boolean, default: false },
})
const model = defineModel({ type: Object, default: null })

const loading = ref(false)
reportUpload(loading)
const opening = ref(false)
const fileInput = ref(null)
const localError = ref('')

function use(media) {
  localError.value = ''
  model.value = { id: media.id, url: media.url, alt: media.alt_text ?? '' }
}

const picking = ref(false)
const imageEdit = useImageEdit(props.endpoint, use)
const { editing, busy: editBusy, error: editError } = imageEdit

async function openEditor() {
  localError.value = ''
  opening.value = true
  try {
    await imageEdit.open(model.value)
  } catch (err) {
    localError.value = err.message
  } finally {
    opening.value = false
  }
}

async function onFile(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  localError.value = fileProblem(file)
  if (localError.value) return
  const body = new FormData()
  const noun = props.noun.charAt(0).toUpperCase() + props.noun.slice(1)
  body.append('alt_text', props.org.trim() ? `${noun} ${props.org.trim()}` : props.label)
  loading.value = true
  try {
    body.append('file', await fitForUpload(file))
    const { data: media } = await apiUpload(props.endpoint, body)
    use(media)
  } catch (err) {
    localError.value = uploadMessage(err)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="logo-field" :class="{ round }">
    <slot name="preview">
      <OrgLogo :logo="model" :org="org" :tone="tone" />
    </slot>
    <div class="side">
      <span class="label">{{ label }} <small>opsional</small></span>
      <div class="acts">
        <input
          ref="fileInput"
          type="file"
          :accept="IMAGE_TYPES.join(',')"
          class="sr-only"
          :aria-label="`Unggah ${noun} ${org || 'organisasi'}`"
          :disabled="loading"
          @change="onFile"
        />
        <AppButton
          type="button"
          size="sm"
          variant="soft"
          :loading="loading"
          @click="fileInput?.click()"
        >
          {{ model ? `Ganti ${noun}` : `Unggah ${noun}` }}
        </AppButton>
        <AppButton size="sm" variant="ghost" :disabled="loading" @click="picking = true">
          Pilih dari Media
        </AppButton>
        <AppButton
          v-if="model?.id"
          size="sm"
          variant="ghost"
          icon="crop"
          :loading="opening"
          :disabled="loading"
          @click="openEditor"
        >
          Edit
        </AppButton>
        <AppButton
          v-if="model"
          type="button"
          size="sm"
          variant="ghost"
          :disabled="loading || opening"
          :aria-label="`Lepas ${noun} ${org || 'organisasi'}`"
          @click="model = null"
        >
          Lepas
        </AppButton>
      </div>
      <span v-if="localError || error" class="err" role="alert">{{ localError || error }}</span>
    </div>
    <MediaPicker
      :open="picking"
      :endpoint="endpoint"
      :exclude="model?.id ? [model.id] : []"
      @select="use"
      @close="picking = false"
    />
    <ImageEditor
      :open="Boolean(editing)"
      :media="editing"
      :endpoint="endpoint"
      :ratio="1"
      :busy="editBusy"
      :error="editError"
      @close="imageEdit.close"
      @save="imageEdit.save"
    />
  </div>
</template>

<style scoped>
.logo-field {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.logo-field :deep(.org-logo) {
  --size: 56px;
}

.side {
  display: grid;
  gap: var(--space-1);
}

.label {
  font-size: var(--text-sm);
  font-weight: var(--weight-bold);
}

.label small {
  margin-left: 6px;
  color: var(--color-muted);
  font-weight: var(--weight-semibold);
}

.acts {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.err {
  color: var(--color-danger);
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
}
</style>
