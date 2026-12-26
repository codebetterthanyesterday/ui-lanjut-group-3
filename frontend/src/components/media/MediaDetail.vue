<script setup>
/**
 * Detail satu berkas media: pratinjau, teks alternatif, tempat pemakaian, dan aksinya.
 * Emit: close, updated(media), edit(media), remove(media)
 */
import { computed, ref, watch } from 'vue'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppModal from '@/components/AppModal.vue'
import FormField from '@/components/FormField.vue'
import FormLock from '@/components/FormLock.vue'
import MediaImage from '@/components/MediaImage.vue'
import { apiFetch, apiUpload } from '@/composables/useApi'
import { useFormState } from '@/composables/useFormState'
import { useToast } from '@/composables/useToast'
import { fitForUpload } from '@/utils/imageCanvas'
import {
  IMAGE_TYPES,
  PDF_TYPE,
  fileProblem,
  formatSize,
  isImage,
  uploadMessage,
} from '@/utils/mediaFiles'

const props = defineProps({
  media: { type: Object, default: null },
  endpoint: { type: String, required: true },
  /** Berkas asli sedang diambil untuk editor gambar. */
  openingEditor: { type: Boolean, default: false },
})
const emit = defineEmits(['close', 'updated', 'edit', 'remove'])

const { toast } = useToast()
const alt = ref('')
const altError = ref('')
const { submitting, isRunning, run, saveReason } = useFormState({
  dirty: () => alt.value.trim() !== (props.media?.alt_text ?? ''),
})
const busy = computed(() => submitting.value || props.openingEditor)
const picker = ref(null)
const problem = ref('')

const image = computed(() => isImage(props.media))
const path = computed(() => `${props.endpoint}/${props.media?.id}`)
const usages = computed(() => props.media?.usages ?? [])
const facts = computed(() => {
  const media = props.media ?? {}
  return [
    ['Ukuran', formatSize(media.size)],
    ['Dimensi', media.width ? `${media.width} × ${media.height} px` : ''],
    ['Jenis', media.mime_type?.split('/')[1]?.toUpperCase()],
    [
      'Diunggah',
      media.created_at &&
        new Date(media.created_at).toLocaleDateString('id-ID', { dateStyle: 'medium' }),
    ],
  ].filter(([, value]) => value)
})

watch(
  () => props.media?.id,
  () => {
    alt.value = props.media?.alt_text ?? ''
    altError.value = ''
    problem.value = ''
  },
  { immediate: true },
)

/** Halaman admin untuk mengubah pemakainya. Anggota hanya melihat labelnya. */
function usageLink({ type, id }) {
  if (!props.endpoint.startsWith('/admin')) return ''
  return {
    project: `/admin/projects/${id}`,
    member: `/admin/members/${id}`,
    page: `/admin/pages/${id}`,
    category: '/admin/categories',
    user: '/admin/account',
  }[type]
}

const saveAlt = () =>
  !saveReason.value &&
  run('alt', async () => {
    altError.value = ''
    try {
      const { data } = await apiFetch(path.value, {
        method: 'PATCH',
        body: { alt_text: alt.value.trim() || null },
      })
      emit('updated', data)
      toast('Teks alternatif tersimpan')
    } catch (err) {
      altError.value = err.fieldErrors?.alt_text || err.message
    }
  })

const replace = (event) => {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  problem.value = fileProblem(file, { pdf: !image.value })
  if (problem.value) return
  return run('replace', async () => {
    try {
      const body = new FormData()
      body.append('file', await fitForUpload(file))
      const { data } = await apiUpload(`${path.value}/replace`, body)
      emit('updated', data)
      toast('Berkas diganti di semua tempat yang memakainya')
    } catch (err) {
      problem.value = uploadMessage(err)
    }
  })
}

const download = () =>
  run('download', async () => {
    try {
      const url = URL.createObjectURL(await apiFetch(`${path.value}/file`, { as: 'blob' }))
      Object.assign(document.createElement('a'), {
        href: url,
        download: props.media.original_name,
      }).click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      toast('Berkas gagal diunduh', { bad: true })
    }
  })

async function copyLink() {
  try {
    await navigator.clipboard.writeText(props.media.url)
    toast('Tautan disalin')
  } catch {
    toast('Tautan tidak bisa disalin di browser ini', { bad: true })
  }
}

function close() {
  if (!busy.value) emit('close')
}
</script>

<template>
  <AppModal :open="Boolean(media)" title="Detail berkas" wide :busy="busy" @close="close">
    <div v-if="media" class="detail">
      <div class="view">
        <MediaImage v-if="image" :src="media.url" :alt="media.alt_text || ''" fit="contain" eager />
        <div v-else class="pdf"><AppIcon name="file" :size="48" /><b>PDF</b></div>
      </div>

      <div class="info">
        <h4>{{ media.original_name }}</h4>
        <dl>
          <div v-for="[label, value] in facts" :key="label">
            <dt>{{ label }}</dt>
            <dd>{{ value }}</dd>
          </div>
        </dl>

        <form v-if="image" class="alt" @submit.prevent="saveAlt">
          <FormLock :locked="busy">
            <FormField
              v-slot="{ id, invalid, describedBy }"
              label="Teks alternatif"
              :error="altError"
            >
              <input
                :id="id"
                v-model="alt"
                class="inp"
                maxlength="255"
                placeholder="Jelaskan isi gambar"
                :aria-invalid="invalid"
                :aria-describedby="describedBy"
              />
            </FormField>
          </FormLock>
          <AppButton
            type="submit"
            size="sm"
            variant="soft"
            :loading="isRunning('alt')"
            :disabled="busy || Boolean(saveReason)"
            :disabled-reason="saveReason"
          >
            Simpan teks
          </AppButton>
        </form>

        <section>
          <h5>Dipakai di</h5>
          <ul v-if="usages.length" class="usages">
            <li v-for="usage in usages" :key="usage.scope + usage.label">
              <RouterLink v-if="usageLink(usage)" :to="usageLink(usage)">
                {{ usage.label }}
              </RouterLink>
              <template v-else>{{ usage.label }}</template>
            </li>
          </ul>
          <p v-else class="muted">Belum dipakai di mana pun.</p>
        </section>

        <div class="acts">
          <AppButton
            v-if="image"
            size="sm"
            variant="soft"
            icon="crop"
            :loading="openingEditor"
            :disabled="busy"
            @click="emit('edit', media)"
          >
            Edit gambar
          </AppButton>
          <AppButton
            size="sm"
            variant="soft"
            icon="refresh"
            :loading="isRunning('replace')"
            :disabled="busy"
            @click="picker?.click()"
          >
            Ganti berkas
          </AppButton>
          <AppButton
            size="sm"
            variant="ghost"
            icon="download"
            :loading="isRunning('download')"
            :disabled="busy"
            @click="download"
          >
            Unduh
          </AppButton>
          <!-- Tautan pustaka anggota hanya berlaku sementara, jadi tidak ditawarkan untuk disalin. -->
          <AppButton
            v-if="endpoint.startsWith('/admin')"
            size="sm"
            variant="ghost"
            icon="copy"
            @click="copyLink"
          >
            Salin tautan
          </AppButton>
          <input
            ref="picker"
            type="file"
            class="sr-only"
            tabindex="-1"
            aria-label="Pilih berkas pengganti"
            :accept="image ? IMAGE_TYPES.join(',') : PDF_TYPE"
            @change="replace"
          />
        </div>
        <p v-if="problem" class="err" role="alert">{{ problem }}</p>
      </div>
    </div>
    <template #footer>
      <AppButton
        variant="ghost"
        class="remove"
        icon="trash"
        :disabled="busy"
        @click="emit('remove', media)"
      >
        Hapus
      </AppButton>
      <AppButton :disabled="busy" @click="close">Selesai</AppButton>
    </template>
  </AppModal>
</template>

<style scoped>
.detail {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
  gap: var(--space-5);
  padding: var(--space-4) var(--space-5) 0;
}

.view {
  position: relative;
  min-height: 280px;
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: var(--color-surface-2);
}

.view > * {
  position: absolute;
  inset: 0;
}

.pdf {
  display: grid;
  gap: var(--space-2);
  place-content: center;
  justify-items: center;
  color: var(--color-muted);
}

.info {
  display: grid;
  gap: var(--space-4);
  align-content: start;
  min-width: 0;
}

h4 {
  overflow-wrap: anywhere;
}

h5 {
  margin-bottom: var(--space-1);
  font-size: var(--text-sm);
}

dl {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-2) var(--space-4);
}

dt,
.muted {
  color: var(--color-muted);
  font-size: var(--text-sm);
}

dd {
  margin: 0;
}

.alt {
  display: grid;
  gap: var(--space-2);
  justify-items: start;
}

.alt .field {
  width: 100%;
}

.usages {
  margin: 0;
  padding-left: var(--space-4);
}

.acts {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.err,
.remove {
  color: var(--color-danger);
}

.remove {
  margin-right: auto;
}

@media (max-width: 760px) {
  .detail {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-4);
  }

  .view {
    min-height: 200px;
  }
}
</style>
