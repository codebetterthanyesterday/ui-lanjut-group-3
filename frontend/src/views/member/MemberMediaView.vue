<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { apiFetch, apiUpload, authToken } from '@/composables/useApi'
import { useToast } from '@/composables/useToast'
import { IMAGE_TYPES, PDF_TYPE, fileProblem, previewUrl, uploadMessage } from '@/utils/mediaFiles'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppModal from '@/components/AppModal.vue'
import EmptyState from '@/components/EmptyState.vue'
import UiState from '@/components/UiState.vue'

const ACCEPTED = [...IMAGE_TYPES, PDF_TYPE]
const { toast } = useToast()
const picker = ref(null)
const queue = ref([])
const problems = ref([])
const dragDepth = ref(0)
const dragging = computed(() => dragDepth.value > 0)
const uploading = ref(false)
const files = ref([])
const loading = ref(true)
const error = ref('')
const search = ref('')
const filter = ref('all')
const deleteTarget = ref(null)
const deleting = ref(false)
/** Jawaban 409 server: { message, usages, can_force }. */
const conflict = ref(null)
let nextId = 0
let disposed = false
let loadVersion = 0
let controller = null

const pending = computed(() =>
  queue.value.filter((item) => ['ready', 'failed'].includes(item.status)),
)
const finished = computed(() => queue.value.filter((item) => item.status === 'done').length)
const processed = computed(
  () => queue.value.filter((item) => ['done', 'failed'].includes(item.status)).length,
)
const visibleFiles = computed(() =>
  files.value.filter((file) => {
    const matches = file.original_name
      .toLocaleLowerCase()
      .includes(search.value.trim().toLocaleLowerCase())
    return (
      matches &&
      (filter.value === 'all' ||
        (filter.value === 'images' ? isImage(file) : file.mime_type === 'application/pdf'))
    )
  }),
)

function isImage(file) {
  return file.mime_type?.startsWith('image/')
}

function formatSize(bytes) {
  if (!Number.isFinite(bytes)) return ''
  return bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

async function load() {
  const version = ++loadVersion
  loading.value = true
  error.value = ''
  try {
    const result = await apiFetch('/member/media')
    if (!disposed && version === loadVersion) files.value = result.data
  } catch (err) {
    if (!disposed && version === loadVersion) error.value = err.payload?.message || err.message
  } finally {
    if (!disposed && version === loadVersion) loading.value = false
  }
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
    const problem = fileProblem(file, { pdf: true })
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
      const body = new FormData()
      body.append('file', item.file)
      try {
        const result = await apiUpload('/member/media', body, {
          signal: controller.signal,
          onProgress: (percent) => (item.progress = percent),
        })
        if (disposed) break
        item.status = 'done'
        successes++
        if (result?.data) {
          files.value = [result.data, ...files.value.filter((file) => file.id !== result.data.id)]
        }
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

async function confirmDelete() {
  if (!deleteTarget.value || deleting.value || uploading.value) return
  const id = deleteTarget.value.id
  deleting.value = true
  try {
    const force = conflict.value?.can_force ? '?force=1' : ''
    await apiFetch('/member/media/' + id + force, { method: 'DELETE' })
    files.value = files.value.filter((file) => file.id !== id)
    conflict.value = null
    deleteTarget.value = null
    toast('Berkas dihapus')
  } catch (err) {
    if (err.status === 409 && err.payload?.usages) conflict.value = err.payload
    else toast(err.payload?.message || err.message, { bad: true })
  } finally {
    deleting.value = false
  }
}

function closeDelete() {
  if (deleting.value) return
  deleteTarget.value = null
  conflict.value = null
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
      <AppButton icon="upload" :disabled="uploading || deleting" @click="picker?.click()">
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
    >
      <AppIcon name="upload" :size="22" />
      <div class="line-text">
        <b>{{ dragging ? 'Lepaskan berkas di sini' : 'Seret berkas ke sini' }}</b>
        <small id="upload-formats">JPG, PNG, WebP, atau PDF, maksimal 2 MB per berkas</small>
      </div>
      <input
        ref="picker"
        type="file"
        multiple
        :accept="ACCEPTED.join(',')"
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
          <button
            type="button"
            class="iconbtn"
            :aria-label="`Keluarkan ${item.file.name} dari antrean`"
            :disabled="uploading"
            @click="discard(item.id)"
          >
            <AppIcon name="x" :size="18" />
          </button>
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

    <section class="leaf library" aria-labelledby="library-title">
      <header class="library-head">
        <div>
          <h2 id="library-title">Pustaka</h2>
          <p class="muted">{{ files.length }} berkas tersimpan</p>
        </div>
        <div class="library-filters">
          <label class="search-box">
            <AppIcon name="search" :size="18" />
            <input
              v-model="search"
              type="search"
              aria-label="Cari media"
              placeholder="Cari berkas…"
            />
          </label>
          <select v-model="filter" class="inp" aria-label="Jenis media">
            <option value="all">Semua jenis</option>
            <option value="images">Gambar</option>
            <option value="pdf">PDF</option>
          </select>
        </div>
      </header>
      <UiState
        :loading="loading"
        :error="error"
        :rows="3"
        :empty="!files.length"
        empty-title="Belum ada media"
        empty-text="Pilih atau seret berkas untuk memulai."
        empty-icon="image"
        @retry="load"
      >
        <EmptyState v-if="!visibleFiles.length" icon="search" title="Tidak ada berkas yang cocok" />
        <div v-else class="media-grid">
          <article v-for="file in visibleFiles" :key="file.id" class="media-card">
            <a
              class="media-preview"
              :href="file.url"
              target="_blank"
              rel="noopener noreferrer"
              :aria-label="`Buka ${file.original_name}`"
            >
              <img
                v-if="isImage(file)"
                :src="file.url"
                :alt="file.alt_text || file.original_name"
                loading="lazy"
              />
              <div v-else class="pdf-preview"><AppIcon name="file" :size="42" /><b>PDF</b></div>
              <span class="open-file"><AppIcon name="arrowUR" :size="18" /></span>
            </a>
            <div class="media-meta">
              <div class="media-name">
                <b :title="file.original_name">{{ file.original_name }}</b>
                <small>{{ formatSize(file.size) }}</small>
              </div>
              <button
                type="button"
                class="iconbtn delete-file"
                :disabled="uploading || deleting"
                :aria-label="`Hapus ${file.original_name}`"
                @click="deleteTarget = file"
              >
                <AppIcon name="trash" :size="18" />
              </button>
            </div>
          </article>
        </div>
      </UiState>
    </section>

    <AppModal :open="Boolean(deleteTarget)" title="Hapus berkas ini?" @close="closeDelete">
      <div v-if="conflict" role="alert">
        <p class="sb2">{{ conflict.message }}</p>
        <ul class="usages">
          <li v-for="usage in conflict.usages" :key="usage.label">{{ usage.label }}</li>
        </ul>
      </div>
      <p v-else class="sb2">
        Berkas <strong>{{ deleteTarget?.original_name }}</strong> akan dihapus permanen. Berkas yang
        masih dipakai profil atau draf tidak dapat dihapus.
      </p>
      <template #footer>
        <AppButton variant="ghost" :disabled="deleting" @click="closeDelete">{{
          conflict && !conflict.can_force ? 'Tutup' : 'Batal'
        }}</AppButton>
        <AppButton
          v-if="!conflict || conflict.can_force"
          variant="danger"
          icon="trash"
          :loading="deleting"
          @click="confirmDelete"
          >{{ conflict ? 'Tetap hapus' : 'Hapus' }}</AppButton
        >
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
.usages {
  margin: var(--space-3) 0 0;
  padding-left: var(--space-5);
}
.muted {
  color: var(--color-muted);
}
.queue-head h2,
.library-head h2 {
  font-size: var(--text-md);
  font-weight: 700;
}
.queue-panel {
  padding: var(--space-5);
  display: grid;
  gap: var(--space-4);
}
.queue-head,
.library-head,
.library-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}
.queue-head .muted,
.library-head .muted {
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
.library-head {
  margin-bottom: var(--space-4);
}
.library-filters {
  flex-wrap: nowrap;
}
.library-filters select.inp.inp.inp.inp {
  width: auto;
}
.search-box {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
  height: 42px;
  padding: 0 10px;
  border-radius: var(--radius-md);
  color: var(--color-muted);
}
.search-box:focus-within {
  box-shadow: 0 0 0 2px var(--color-ink);
}
.search-box input {
  min-width: 0;
  width: 150px;
  border: 0;
  background: transparent;
  color: var(--color-ink);
  outline: 0;
}
.media-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 190px), 1fr));
  gap: var(--space-4);
}
.media-card {
  min-width: 0;
}
.media-preview {
  position: relative;
  display: grid;
  place-items: center;
  aspect-ratio: 4 / 3;
  border-radius: var(--radius-lg);
  overflow: hidden;
  background: var(--color-surface-2);
}
.media-preview img {
  height: 100%;
  width: 100%;
  object-fit: contain;
  transition: transform var(--duration-base) var(--ease-out);
}
.media-preview:hover img {
  transform: scale(1.04);
}
.pdf-preview {
  display: grid;
  justify-items: center;
  gap: var(--space-2);
  color: var(--color-muted);
}
.open-file {
  display: grid;
  place-items: center;
  position: absolute;
  top: var(--space-2);
  right: var(--space-2);
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--glass-pop);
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
.iconbtn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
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
  .library-filters {
    width: 100%;
  }
  .search-box {
    flex: 1;
  }
  .search-box input {
    width: 100%;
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
  .media-preview:hover img {
    transform: none;
  }
}
</style>
