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
import AppButton from '@/components/AppButton.vue'
import OrgLogo from '@/components/OrgLogo.vue'
import { useApi } from '@/composables/useApi'

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']
const MAX_BYTES = 2 * 1024 * 1024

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

const { post, loading } = useApi()
const fileInput = ref(null)
const localError = ref('')

async function onFile(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  localError.value = ''
  if (!ALLOWED_TYPES.includes(file.type)) {
    localError.value = `Format ${props.noun} harus JPG, PNG, WebP, atau SVG.`
    return
  }
  if (file.size > MAX_BYTES) {
    localError.value = `Ukuran ${props.noun} maksimal 2 MB.`
    return
  }
  const body = new FormData()
  body.append('file', file)
  const noun = props.noun.charAt(0).toUpperCase() + props.noun.slice(1)
  body.append('alt_text', props.org.trim() ? `${noun} ${props.org.trim()}` : props.label)
  const response = await post(props.endpoint, body)
  const media = response?.data
  if (!media?.id) {
    localError.value = `Gagal mengunggah ${props.noun}. Coba lagi.`
    return
  }
  model.value = { id: media.id, url: media.url, alt: media.alt_text ?? '' }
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
          accept="image/jpeg,image/png,image/webp,image/svg+xml"
          class="sr-only"
          :aria-label="`Unggah ${noun} ${org || 'organisasi'}`"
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
        <AppButton
          v-if="model"
          type="button"
          size="sm"
          variant="ghost"
          :aria-label="`Lepas ${noun} ${org || 'organisasi'}`"
          @click="model = null"
        >
          Lepas
        </AppButton>
      </div>
      <span v-if="localError || error" class="err" role="alert">{{ localError || error }}</span>
    </div>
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
