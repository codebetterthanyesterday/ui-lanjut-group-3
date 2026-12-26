<script setup>
/**
 * Halaman pustaka Media, dipakai panel Admin dan Anggota: antrean unggah, cari dan saring,
 * detail, edit gambar, pilih banyak, dan Tempat Sampah.
 * Props: endpoint, pdf (terima PDF juga), hint (keterangan saat kosong)
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { apiFetch, apiUpload, authToken } from '@/composables/useApi'
import { useToast } from '@/composables/useToast'
import {
  IMAGE_TYPES,
  PDF_TYPE,
  fileProblem,
  formatSize,
  isImage,
  previewUrl,
  uploadMessage,
} from '@/utils/mediaFiles'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppModal from '@/components/AppModal.vue'
import BaseButton from '@/components/BaseButton.vue'
import IconButton from '@/components/IconButton.vue'
import MediaImage from '@/components/MediaImage.vue'
import CategoryFilter from '@/components/CategoryFilter.vue'
import FilterBar from '@/components/admin/FilterBar.vue'
import UiState from '@/components/UiState.vue'
import ImageEditor from './ImageEditor.vue'
import MediaDetail from './MediaDetail.vue'
import { useImageEdit } from '@/composables/useImageEdit'
import { useRowActions } from '@/composables/useRowActions'
import { useMediaLibrary } from '@/composables/useMediaLibrary'
import { fitForUpload } from '@/utils/imageCanvas'
import { useTouch } from '@/composables/useTouch'

const props = defineProps({
  endpoint: { type: String, required: true },
  pdf: { type: Boolean, default: false },
  hint: { type: String, default: 'Pilih berkas untuk memulai.' },
})

const accepted = computed(() => (props.pdf ? [...IMAGE_TYPES, PDF_TYPE] : IMAGE_TYPES))
const { toast } = useToast()
const picker = ref(null)
const queue = ref([])
const problems = ref([])
const dragDepth = ref(0)
const dragging = computed(() => dragDepth.value > 0)
const uploading = ref(false)
const library = useMediaLibrary(props.endpoint)
const {
  filters,
  items: files,
  total,
  hasMore,
  loading,
  loadingMore,
  error,
  load,
  loadMore,
} = library
const inTrash = computed(() => filters.trashed === '1')
const filtered = computed(() =>
  Boolean(filters.search.trim() || filters.type || filters.usage || filters.alt),
)
const selected = ref([])
const detail = ref(null)
/** Berkas yang menunggu konfirmasi hapus. */
const deleteTargets = ref([])
const deleting = ref(false)
/** Yang ditolak server: [{ media, message, usages, can_force }]. */
const rejected = ref([])
const { isBusy, run: runRow } = useRowActions()
const UPLOAD_WAIT = 'Tunggu unggahan selesai atau batalkan dulu.'
let nextId = 0
let disposed = false
let controller = null

const pending = computed(() =>
  queue.value.filter((item) => ['ready', 'failed'].includes(item.status)),
)
const finished = computed(() => queue.value.filter((item) => item.status === 'done').length)
const processed = computed(
  () => queue.value.filter((item) => ['done', 'failed'].includes(item.status)).length,
)

const views = [
  { value: '', label: 'Pustaka' },
  { value: '1', label: 'Tempat Sampah' },
]
const fields = computed(() => [
  ...(props.pdf
    ? [
        {
          key: 'type',
          label: 'Jenis media',
          short: 'Jenis',
          options: [
            { value: '', label: 'Semua jenis' },
            { value: 'image', label: 'Gambar' },
            { value: 'pdf', label: 'PDF' },
          ],
        },
      ]
    : []),
  {
    key: 'usage',
    label: 'Pemakaian',
    options: [
      { value: '', label: 'Semua' },
      { value: 'used', label: 'Dipakai' },
      { value: 'unused', label: 'Tidak dipakai' },
    ],
  },
  {
    key: 'alt',
    label: 'Teks alternatif',
    options: [
      { value: '', label: 'Semua' },
      { value: 'missing', label: 'Belum diisi' },
    ],
  },
  {
    key: 'sort',
    label: 'Urutan',
    options: [
      { value: '', label: 'Terbaru' },
      { value: 'oldest', label: 'Terlama' },
      { value: 'name', label: 'Nama' },
      { value: 'size', label: 'Terbesar' },
    ],
  },
])

// Pilihan hanya berlaku untuk berkas yang sedang terlihat.
watch(files, (rows) => {
  selected.value = selected.value.filter((id) => rows.some((row) => row.id === id))
})

function updateFilters(next) {
  Object.assign(filters, next)
}

const imageEdit = useImageEdit(props.endpoint, (media, { replace }) => {
  detail.value = null
  toast(replace ? 'Gambar asli diganti' : 'Salinan hasil edit disimpan')
  if (replace) library.patch(media)
  else load()
})
const { editing, busy: editBusy, error: editError } = imageEdit

const openingEditor = ref(false)
async function openEditor(media) {
  if (openingEditor.value) return
  openingEditor.value = true
  try {
    await imageEdit.open(media)
  } catch (err) {
    toast(err.message, { bad: true })
  } finally {
    openingEditor.value = false
  }
}

function onUpdated(media) {
  detail.value = media
  library.patch(media)
}

onMounted(load)

function signature(file) {
  return [file.name, file.size, file.lastModified, file.type].join(':')
}

function addFiles(selection) {
  if (uploading.value || deleting.value) return
  problems.value = []
  const seen = new Set(queue.value.map((item) => signature(item.file)))
  for (const file of selection) {
    const label = file.name
    const problem = fileProblem(file, { pdf: props.pdf })
    if (problem) {
      problems.value.push(`${label}: ${problem}`)
      continue
    }
    if (seen.has(signature(file))) {
      problems.value.push(`${label}: sudah ada dalam antrean.`)
      continue
    }
    seen.add(signature(file))
    const image =
      file.type.startsWith('image/') || (!file.type && /\.(jpe?g|png|webp)$/i.test(label))
    queue.value.push({
      id: ++nextId,
      file,
      image,
      preview: image ? previewUrl(file) : '',
      status: 'ready',
      progress: 0,
      message: '',
    })
  }
}

function choose(event) {
  addFiles(Array.from(event.target.files || []))
  // File yang sama bisa dipilih ulang setelah dikeluarkan dari antrean.
  event.target.value = ''
}

function enter(event) {
  if (!Array.from(event.dataTransfer?.types || []).includes('Files')) return
  if (!uploading.value && !deleting.value) dragDepth.value++
}

function over(event) {
  if (event.dataTransfer)
    event.dataTransfer.dropEffect = uploading.value || deleting.value ? 'none' : 'copy'
}

function leave() {
  dragDepth.value = Math.max(0, dragDepth.value - 1)
}

function drop(event) {
  dragDepth.value = 0
  addFiles(Array.from(event.dataTransfer?.files || []))
}

function release(item) {
  if (item.preview) URL.revokeObjectURL(item.preview)
}

function discard(id) {
  if (uploading.value) return
  const item = queue.value.find((entry) => entry.id === id)
  if (item) release(item)
  queue.value = queue.value.filter((entry) => entry.id !== id)
}

function clearFinished() {
  if (uploading.value) return
  for (const item of queue.value.filter((entry) => entry.status === 'done')) release(item)
  queue.value = queue.value.filter((entry) => entry.status !== 'done')
}

async function uploadAll() {
  if (uploading.value || deleting.value || !pending.value.length) return
  const batch = [...pending.value]
  uploading.value = true
  controller = new AbortController()
  dragDepth.value = 0
  for (const item of batch) {
    item.status = 'ready'
    item.message = ''
  }
  let successes = 0
  try {
    for (const item of batch) {
      if (disposed) break
      item.status = 'uploading'
      item.progress = 0
      try {
        const body = new FormData()
        body.append('file', await fitForUpload(item.file))
        if (disposed) break
        await apiUpload(props.endpoint, body, {
          signal: controller.signal,
          onProgress: (percent) => (item.progress = percent),
        })
        if (disposed) break
        item.status = 'done'
        successes++
      } catch (err) {
        if (disposed) break
        if (err.name === 'AbortError') {
          // Dibatalkan pemakai: berkas ini dan sisanya kembali menunggu di antrean.
          item.status = 'ready'
          break
        }
        item.status = 'failed'
        item.message = uploadMessage(err)
        // Sesi tidak lagi valid: jangan mengirim antrean sisanya.
        if (err.status === 401) break
      }
    }
    if (!disposed) {
      if (successes) toast(`${successes} berkas berhasil diunggah`)
      if (batch.some((item) => item.status === 'failed'))
        toast('Beberapa unggahan belum berhasil. Kamu bisa mencoba lagi.', { bad: true })
      if (successes) await load()
    }
  } finally {
    uploading.value = false
  }
}

function cancelUpload() {
  controller?.abort()
}

function askDelete(targets) {
  if (uploading.value || !targets.length) return
  detail.value = null
  rejected.value = []
  deleteTargets.value = targets
}

const forceable = computed(() => rejected.value.filter((item) => item.can_force))

/** Hapus satu per satu supaya yang ditolak bisa dilaporkan sendiri-sendiri. */
async function confirmDelete() {
  if (deleting.value) return
  const force = rejected.value.length > 0
  const targets = force ? forceable.value.map((item) => item.media) : deleteTargets.value
  const blocked = rejected.value.filter((item) => !item.can_force)
  const removed = []
  deleting.value = true
  for (const media of targets) {
    try {
      await apiFetch(`${props.endpoint}/${media.id}`, {
        method: 'DELETE',
        query: { force: force ? 1 : '' },
      })
      removed.push(media.id)
    } catch (err) {
      blocked.push({
        media,
        message: err.payload?.message || err.message,
        usages: err.payload?.usages ?? [],
        can_force: err.payload?.can_force ?? false,
      })
      if (err.status === 401) break
    }
  }
  deleting.value = false
  if (disposed) return
  library.drop(removed)
  rejected.value = blocked
  if (!blocked.length) deleteTargets.value = []
  if (removed.length) {
    toast(
      inTrash.value
        ? `${removed.length} berkas dihapus permanen`
        : `${removed.length} berkas dipindahkan ke Tempat Sampah`,
    )
    if (!files.value.length && hasMore.value) load()
  }
}

function closeDelete() {
  if (deleting.value) return
  deleteTargets.value = []
  rejected.value = []
}

async function restore(media) {
  if (isBusy(media.id)) return
  try {
    await runRow(media.id, () =>
      apiFetch(`${props.endpoint}/${media.id}/restore`, { method: 'POST' }),
    )
    library.drop([media.id])
    toast(`${media.original_name} dipulihkan`)
  } catch (err) {
    toast(err.payload?.message || err.message, { bad: true })
  }
}

/** Sisa hari sebelum dihapus permanen (server: Media::TRASH_DAYS). */
function daysLeft(media) {
  const age = (Date.now() - new Date(media.deleted_at)) / 86_400_000
  return Math.max(0, Math.ceil(30 - age))
}

onBeforeRouteLeave(() => {
  if (uploading.value && authToken.value)
    return window.confirm(
      'Unggahan masih berlangsung. Tinggalkan halaman dan hentikan antrean yang belum dikirim?',
    )
})
onBeforeUnmount(() => {
  disposed = true
  controller?.abort()
  queue.value.forEach(release)
})

const touch = useTouch()
const dropTitle = computed(() => {
  if (touch) return 'Pilih berkas dari perangkat'
  return dragging.value ? 'Lepaskan berkas di sini' : 'Seret berkas ke sini'
})

const statusLabel = {
  ready: 'Siap diunggah',
  uploading: 'Mengunggah…',
  done: 'Berhasil',
  failed: 'Gagal',
}
</script>

<template>
  <section class="page media-page">
    <header class="ahead">
      <h1>Media</h1>
      <AppButton
        icon="upload"
        :disabled="uploading || deleting"
        :disabled-reason="uploading ? UPLOAD_WAIT : ''"
        @click="picker?.click()"
      >
        Pilih berkas
      </AppButton>
    </header>

    <div
      class="leaf dropzone"
      :class="{ dragging, uploading }"
      @dragenter.prevent="enter"
      @dragover.prevent="over"
      @dragleave.prevent="leave"
      @drop.prevent="drop"
      @click="touch && !uploading && !deleting && $event.target !== picker && picker?.click()"
    >
      <AppIcon name="upload" :size="22" />
      <div class="line-text">
        <b>{{ dropTitle }}</b>
        <small id="upload-formats"
          >{{ pdf ? 'JPG, PNG, WebP, atau PDF maksimal 2 MB.' : 'JPG, PNG, atau WebP.' }} Foto besar
          diperkecil otomatis.</small
        >
      </div>
      <input
        ref="picker"
        type="file"
        multiple
        :accept="accepted.join(',')"
        class="sr-only"
        tabindex="-1"
        aria-label="Pilih berkas untuk diunggah"
        :disabled="uploading || deleting"
        @change="choose"
      />
    </div>

    <ul v-if="problems.length" class="problems" role="alert">
      <li v-for="(problem, i) in problems" :key="i">{{ problem }}</li>
    </ul>

    <section v-if="queue.length" class="leaf queue-panel" aria-labelledby="queue-title">
      <header class="queue-head">
        <div>
          <h2 id="queue-title">Antrean unggahan</h2>
          <p class="muted" role="status">{{ finished }} dari {{ queue.length }} berkas berhasil</p>
        </div>
        <AppButton
          v-if="finished"
          variant="ghost"
          size="sm"
          :disabled="uploading"
          :disabled-reason="UPLOAD_WAIT"
          @click="clearFinished"
          >Bersihkan yang berhasil</AppButton
        >
      </header>
      <progress
        v-if="uploading"
        class="queue-progress"
        :value="processed"
        :max="queue.length"
        aria-label="Berkas yang telah diproses"
      ></progress>
      <ul class="queue-list">
        <li v-for="item in queue" :key="item.id" class="queue-row" :class="item.status">
          <div class="queue-thumb">
            <img v-if="item.preview" :src="item.preview" alt="" />
            <AppIcon v-else :name="item.image ? 'image' : 'file'" :size="25" />
          </div>
          <div class="queue-info">
            <b :title="item.file.name">{{ item.file.name }}</b>
            <small>{{ formatSize(item.file.size) }}</small>
            <small v-if="item.message" class="failure">{{ item.message }}</small>
          </div>
          <span class="queue-state" :class="item.status">
            <AppIcon v-if="item.status === 'done'" name="check" :size="16" />
            <AppIcon v-else-if="item.status === 'failed'" name="alert" :size="16" />
            <span
              v-else-if="item.status === 'uploading'"
              class="upload-spinner"
              aria-hidden="true"
            ></span>
            {{
              item.status === 'uploading' && item.progress < 100
                ? `Mengunggah ${item.progress}%`
                : statusLabel[item.status]
            }}
          </span>
          <IconButton
            icon="x"
            :size="18"
            :label="`Keluarkan ${item.file.name} dari antrean`"
            :disabled="uploading"
            :disabled-reason="UPLOAD_WAIT"
            @click="discard(item.id)"
          />
        </li>
      </ul>
      <AppButton v-if="uploading" variant="ghost" @click="cancelUpload"
        >Batalkan unggahan</AppButton
      >
      <AppButton
        v-if="pending.length || uploading"
        icon="upload"
        :loading="uploading"
        :disabled="deleting"
        @click="uploadAll"
      >
        {{ uploading ? 'Mengunggah…' : `Unggah ${pending.length} berkas` }}
      </AppButton>
    </section>

    <section class="leaf library" aria-label="Pustaka media">
      <FilterBar
        :model-value="filters"
        :fields="fields"
        search-placeholder="Cari nama berkas atau teks alternatif"
        @update:model-value="updateFilters"
      >
        <template #tabs>
          <CategoryFilter v-model="filters.trashed" :options="views" label="Tampilan" />
        </template>
      </FilterBar>

      <div class="library-bar">
        <p class="muted" role="status">
          {{ selected.length ? `${selected.length} dipilih` : `${total} berkas` }}
          <template v-if="inTrash">. Dihapus permanen setelah 30 hari.</template>
        </p>
        <template v-if="selected.length">
          <AppButton size="sm" variant="ghost" @click="selected = []">Batal pilih</AppButton>
          <AppButton
            size="sm"
            variant="danger"
            icon="trash"
            :disabled="uploading"
            :disabled-reason="UPLOAD_WAIT"
            @click="askDelete(files.filter((file) => selected.includes(file.id)))"
          >
            {{ inTrash ? 'Hapus permanen' : 'Hapus' }}
          </AppButton>
        </template>
      </div>

      <UiState
        :loading="loading"
        :error="error"
        :rows="3"
        :empty="!files.length"
        error-title="Gagal memuat media"
        :empty-title="
          filtered
            ? 'Tidak ada berkas yang cocok'
            : inTrash
              ? 'Tempat Sampah kosong'
              : 'Belum ada media'
        "
        :empty-text="
          filtered
            ? 'Ubah kata kunci atau saringan.'
            : inTrash
              ? 'Tidak ada berkas terhapus.'
              : hint
        "
        :empty-icon="filtered ? 'search' : inTrash ? 'trash' : 'image'"
        @retry="load"
      >
        <ul class="plain-list media-grid">
          <li
            v-for="file in files"
            :key="file.id"
            class="media-card"
            :class="{ selected: selected.includes(file.id) }"
          >
            <BaseButton
              class="media-preview"
              :disabled="inTrash"
              disabled-reason="Pulihkan berkas ini dulu untuk membuka detailnya."
              :aria-label="`Buka detail ${file.original_name}`"
              @click="detail = file"
            >
              <MediaImage v-if="isImage(file)" :src="file.url" alt="" fit="contain" />
              <span v-else class="pdf-preview"><AppIcon name="file" :size="42" /><b>PDF</b></span>
            </BaseButton>
            <label class="pick">
              <input
                v-model="selected"
                type="checkbox"
                :value="file.id"
                :aria-label="`Pilih ${file.original_name}`"
              />
            </label>
            <div class="media-meta">
              <div class="media-name">
                <b :title="file.original_name">{{ file.alt_text || file.original_name }}</b>
                <small v-if="inTrash">{{ daysLeft(file) }} hari lagi</small>
                <small v-else>
                  {{ formatSize(file.size) }}
                  <template v-if="file.usages">
                    · {{ file.usages.length ? 'Dipakai' : 'Tidak dipakai' }}
                  </template>
                </small>
              </div>
              <IconButton
                v-if="inTrash"
                icon="history"
                :size="18"
                :label="`Pulihkan ${file.original_name}`"
                title="Pulihkan"
                :loading="isBusy(file.id)"
                @click="restore(file)"
              />
              <IconButton
                class="delete-file"
                icon="trash"
                :size="18"
                :label="`${inTrash ? 'Hapus permanen' : 'Hapus'} ${file.original_name}`"
                :disabled="uploading || deleting || isBusy(file.id)"
                :disabled-reason="uploading ? UPLOAD_WAIT : ''"
                @click="askDelete([file])"
              />
            </div>
          </li>
        </ul>
        <AppButton
          v-if="hasMore"
          class="more"
          variant="soft"
          :loading="loadingMore"
          @click="loadMore"
        >
          Muat lebih banyak
        </AppButton>
      </UiState>
    </section>

    <MediaDetail
      :media="detail"
      :endpoint="endpoint"
      :opening-editor="openingEditor"
      @close="detail = null"
      @updated="onUpdated"
      @edit="openEditor"
      @remove="askDelete([$event])"
    />
    <ImageEditor
      :open="Boolean(editing)"
      :media="editing"
      :endpoint="endpoint"
      :busy="editBusy"
      :error="editError"
      replaceable
      @close="imageEdit.close"
      @save="imageEdit.save"
    />

    <AppModal
      :open="deleteTargets.length > 0"
      :title="inTrash ? 'Hapus permanen?' : 'Hapus berkas?'"
      :busy="deleting"
      @close="closeDelete"
    >
      <div v-if="rejected.length" class="rejected" role="alert">
        <div v-for="item in rejected" :key="item.media.id">
          <p>
            <strong>{{ item.media.original_name }}</strong
            >: {{ item.message }}
          </p>
          <ul v-if="item.usages.length">
            <li v-for="usage in item.usages" :key="usage.scope + usage.label">{{ usage.label }}</li>
          </ul>
        </div>
      </div>
      <p v-else class="sb2">
        <strong>{{
          deleteTargets.length === 1
            ? deleteTargets[0].original_name
            : `${deleteTargets.length} berkas`
        }}</strong>
        {{
          inTrash
            ? 'akan dihapus permanen dan tidak bisa dikembalikan.'
            : 'akan dipindahkan ke Tempat Sampah dan bisa dipulihkan selama 30 hari.'
        }}
      </p>
      <template #footer>
        <AppButton variant="ghost" :disabled="deleting" @click="closeDelete">
          {{ rejected.length && !forceable.length ? 'Tutup' : 'Batal' }}
        </AppButton>
        <AppButton
          v-if="!rejected.length || forceable.length"
          variant="danger"
          icon="trash"
          :loading="deleting"
          @click="confirmDelete"
        >
          {{ rejected.length ? 'Tetap hapus' : inTrash ? 'Hapus permanen' : 'Hapus' }}
        </AppButton>
      </template>
    </AppModal>
  </section>
</template>

<style scoped>
.media-page {
  min-width: 0;
}
.dropzone {
  position: relative;
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: var(--space-4);
  padding: 18px 22px;
  border-style: dashed;
  border-color: var(--color-line-strong);
  color: var(--color-muted);
}
.dropzone b {
  color: var(--color-ink);
}
.dropzone.dragging {
  border-color: var(--color-ink);
  background: color-mix(in srgb, var(--color-accent-lime) 35%, var(--panel-field));
}
.problems {
  margin: 0 0 var(--space-4);
  padding: 12px 18px 12px 34px;
  border-radius: var(--radius-lg);
  background: var(--color-danger-bg);
  color: var(--color-danger);
}
.rejected {
  display: grid;
  gap: var(--space-4);
  padding: var(--space-3) var(--space-5) 0;
}
.rejected ul {
  margin: var(--space-2) 0 0;
  padding-left: var(--space-5);
}
.muted {
  color: var(--color-muted);
}
.queue-head h2 {
  font-size: var(--text-md);
  font-weight: 700;
}
.queue-panel {
  padding: var(--space-5);
  display: grid;
  gap: var(--space-4);
}
.queue-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}
.queue-head .muted,
.library-bar .muted {
  font-size: var(--text-sm);
}
.queue-list {
  display: grid;
  gap: var(--space-2);
  padding: 0;
  margin: 0;
  list-style: none;
}
.queue-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto auto;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3);
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-line);
}
.queue-row.done {
  background: color-mix(in srgb, var(--color-success-bg) 55%, transparent);
}
.queue-thumb {
  width: 50px;
  height: 50px;
  background: var(--color-surface-2);
  border-radius: var(--radius-md);
  display: grid;
  place-items: center;
  overflow: hidden;
}
.queue-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.queue-info {
  min-width: 0;
}
.queue-info b,
.media-name b {
  display: block;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.queue-info small,
.media-name small {
  display: block;
  color: var(--color-muted);
}
.queue-info .failure {
  color: var(--color-danger);
  overflow-wrap: anywhere;
}
.queue-state {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  color: var(--color-muted);
  font-size: var(--text-xs);
  font-weight: var(--weight-bold);
}
.queue-state.done {
  color: var(--color-success);
}
.queue-state.failed {
  color: var(--color-danger);
}
.queue-panel > .btn {
  justify-self: end;
}
.queue-progress {
  width: 100%;
  accent-color: var(--color-success);
}
.upload-spinner {
  height: 15px;
  width: 15px;
  border: 2px solid var(--color-line-strong);
  border-top-color: var(--color-primary);
  border-radius: 50%;
  animation: upload-spin 0.8s linear infinite;
}
@keyframes upload-spin {
  to {
    transform: rotate(360deg);
  }
}
.library {
  padding: 14px 22px 22px;
}
.library-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  min-height: 44px;
  margin-bottom: var(--space-3);
}
.library-bar .muted {
  flex: 1;
}
.more {
  display: flex;
  margin: var(--space-5) auto 0;
}
.media-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 190px), 1fr));
  gap: var(--space-4);
}
.media-card {
  position: relative;
  min-width: 0;
}
.pick {
  position: absolute;
  top: var(--space-2);
  left: var(--space-2);
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: var(--radius-md);
  background: var(--glass-pop);
  cursor: pointer;
}
.pick input {
  width: 18px;
  height: 18px;
  accent-color: var(--color-primary);
}
.media-card.selected .media-preview {
  outline: 3px solid var(--color-primary);
  outline-offset: 2px;
}
.media-preview {
  position: relative;
  width: 100%;
  padding: 0;
  border: 0;
  color: inherit;
  cursor: pointer;
  display: grid;
  place-items: center;
  aspect-ratio: 4 / 3;
  border-radius: var(--radius-lg);
  overflow: hidden;
  background: var(--color-surface-2);
}
.media-preview[aria-disabled='true'] {
  opacity: 0.6;
}
.pdf-preview {
  display: grid;
  justify-items: center;
  gap: var(--space-2);
  color: var(--color-muted);
}
.media-meta {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-1) 0;
}
.media-name {
  flex: 1;
  min-width: 0;
}
.delete-file:hover {
  color: var(--color-danger);
  background: var(--color-danger-bg);
}
@media (max-width: 860px) {
  .dropzone small {
    white-space: normal;
  }
}

@media (max-width: 600px) {
  .queue-panel {
    padding: var(--space-3);
  }
  .queue-row {
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: var(--space-2);
  }
  .queue-state {
    grid-column: 2;
    grid-row: 2;
  }
  .queue-row > .iconbtn {
    grid-column: 3;
    grid-row: 1;
  }
  .media-grid {
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 145px), 1fr));
    gap: var(--space-3);
  }
  .queue-panel > .btn {
    justify-self: stretch;
  }
}
@media (prefers-reduced-motion: reduce) {
  .upload-spinner {
    animation: none;
  }
}
</style>
