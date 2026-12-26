<script setup>
/**
 * Editor galeri proyek (E10-03), di tab Galeri di bawah sampul.
 * - Tambah: unggah baru lewat ImageUploader, atau pilih dari pustaka Media yang sudah ada.
 * - Tiap gambar punya keterangan, tombol naik/turun (aksesibel), dan Hapus dari galeri
 *   (hanya melepas dari galeri, berkas Media tidak dihapus).
 * - Maksimal 20 gambar, sama dengan aturan backend.
 *
 * v-model: [{ media_id, url, alt, caption }] — urutan array = urutan tampil.
 */
import { computed, ref } from 'vue'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import BaseButton from '@/components/BaseButton.vue'
import ImageUploader from '@/components/ImageUploader.vue'
import MediaImage from '@/components/MediaImage.vue'
import ImageEditor from '@/components/media/ImageEditor.vue'
import MediaPicker from '@/components/media/MediaPicker.vue'
import { useImageEdit } from '@/composables/useImageEdit'

const GALLERY_MAX = 20

const props = defineProps({
  modelValue: { type: Array, default: () => [] },
  errorFor: { type: Function, default: () => '' },
  endpoint: { type: String, default: '/admin/media' },
})
const emit = defineEmits(['update:modelValue'])

const items = computed(() => props.modelValue ?? [])
const full = computed(() => items.value.length >= GALLERY_MAX)
const status = ref('')

function update(next, message) {
  emit('update:modelValue', next)
  status.value = message
}

function add(media) {
  if (full.value || items.value.some((item) => item.media_id === media.id)) return
  update(
    [
      ...items.value,
      { media_id: media.id, url: media.url, alt: media.alt_text ?? '', caption: '' },
    ],
    `Gambar ditambahkan ke galeri (${items.value.length + 1} / ${GALLERY_MAX}).`,
  )
}

// ImageUploader dipakai sekali per unggahan: setelah berhasil, dipasang ulang (key baru)
// supaya kosong lagi. Gambar yang sudah di galeri tidak bisa dihapus dari sini.
const uploaderKey = ref(0)
const pending = ref(null)
function onUploaded(media) {
  add(media)
  pending.value = null
  uploaderKey.value++
}

function setCaption(index, caption) {
  const next = items.value.map((item, i) => (i === index ? { ...item, caption } : item))
  emit('update:modelValue', next)
}

function move(index, delta) {
  const target = index + delta
  if (target < 0 || target >= items.value.length) return
  const next = [...items.value]
  ;[next[index], next[target]] = [next[target], next[index]]
  update(next, `Gambar ${index + 1} dipindah ke posisi ${target + 1}.`)
}

function remove(index) {
  update(
    items.value.filter((_, i) => i !== index),
    `Gambar ${index + 1} dihapus dari galeri. Berkas tetap ada di Media.`,
  )
}

// ---- Pilih dari pustaka Media ----
const pickerOpen = ref(false)
const usedIds = computed(() => items.value.map((item) => item.media_id))

// ---- Edit gambar: salinan hasil edit menggantikan gambar itu di galeri ini saja. ----
let editIndex = -1
const imageEdit = useImageEdit(props.endpoint, (media) => {
  const next = items.value.map((item, i) =>
    i === editIndex
      ? { ...item, media_id: media.id, url: media.url, alt: media.alt_text ?? item.alt }
      : item,
  )
  update(next, `Gambar ${editIndex + 1} diganti dengan hasil edit.`)
})
const { editing, busy: editBusy, error: editError } = imageEdit
const editFailure = ref('')
/** Gambar yang editornya sedang disiapkan; urutan dikunci karena hasilnya menempel ke indeks. */
const opening = ref(-1)

async function openEditor(index) {
  editIndex = index
  editFailure.value = ''
  opening.value = index
  try {
    await imageEdit.open({ id: items.value[index].media_id })
  } catch (err) {
    editFailure.value = err.message
  } finally {
    opening.value = -1
  }
}
</script>

<template>
  <section class="gallery-editor" aria-labelledby="gallery-editor-title">
    <header>
      <div>
        <h3 id="gallery-editor-title">Galeri proyek</h3>
        <p>Tampil di halaman detail proyek. Urutan di sini = urutan tampil.</p>
      </div>
      <span class="count" :class="{ full }">{{ items.length }} / {{ GALLERY_MAX }}</span>
    </header>

    <p v-if="errorFor('gallery')" class="err" role="alert">{{ errorFor('gallery') }}</p>

    <ol v-if="items.length" class="grid">
      <li v-for="(item, index) in items" :key="item.media_id" class="item">
        <MediaImage :src="item.url" :alt="item.alt || `Gambar galeri ${index + 1}`" ratio="4 / 3" />
        <span class="no">{{ index + 1 }}</span>
        <label class="caption">
          <span class="sr-only">Keterangan gambar {{ index + 1 }}</span>
          <input
            class="inp"
            type="text"
            maxlength="160"
            placeholder="Keterangan (opsional)"
            :value="item.caption"
            :aria-invalid="Boolean(errorFor(`gallery.${index}.caption`))"
            @input="setCaption(index, $event.target.value)"
          />
        </label>
        <p
          v-if="errorFor(`gallery.${index}.caption`) || errorFor(`gallery.${index}.media_id`)"
          class="err"
          role="alert"
        >
          {{ errorFor(`gallery.${index}.caption`) || errorFor(`gallery.${index}.media_id`) }}
        </p>
        <div class="actions">
          <BaseButton
            class="icon"
            :disabled="index === 0 || opening >= 0"
            :disabled-reason="index === 0 ? 'Gambar ini sudah paling depan.' : ''"
            :aria-label="`Pindahkan gambar ${index + 1} ke atas`"
            @click="move(index, -1)"
          >
            <AppIcon name="chevL" :size="16" />
          </BaseButton>
          <BaseButton
            class="icon"
            :disabled="index === items.length - 1 || opening >= 0"
            :disabled-reason="index === items.length - 1 ? 'Gambar ini sudah paling belakang.' : ''"
            :aria-label="`Pindahkan gambar ${index + 1} ke bawah`"
            @click="move(index, 1)"
          >
            <AppIcon name="chevR" :size="16" />
          </BaseButton>
          <BaseButton
            class="icon"
            :loading="opening === index"
            :disabled="opening >= 0"
            :aria-label="`Edit gambar ${index + 1}`"
            @click="openEditor(index)"
          >
            <span v-if="opening === index" class="spinner" aria-hidden="true"></span>
            <AppIcon v-else name="crop" :size="16" />
          </BaseButton>
          <button
            type="button"
            class="remove"
            :disabled="opening >= 0"
            :aria-label="`Hapus gambar ${index + 1} dari galeri`"
            @click="remove(index)"
          >
            <AppIcon name="x" :size="14" />
            Hapus
          </button>
        </div>
      </li>
    </ol>
    <p v-else class="empty">
      Belum ada gambar. Galeri yang kosong tidak ditampilkan di halaman proyek.
    </p>

    <p v-if="full" class="limit" role="status">
      Galeri sudah {{ GALLERY_MAX }} gambar (batas maksimal). Hapus satu untuk menambah yang baru.
    </p>
    <div v-else class="add">
      <ImageUploader
        :key="uploaderKey"
        :endpoint="endpoint"
        v-model="pending"
        label="Tambah gambar galeri"
        hint="JPG, PNG, atau WebP. Langsung masuk ke galeri."
        :library="false"
        @uploaded="onUploaded"
      />
      <AppButton variant="ghost" size="sm" icon="image" class="pick" @click="pickerOpen = true">
        Pilih dari Media
      </AppButton>
    </div>
    <p v-if="editFailure" class="err" role="alert">{{ editFailure }}</p>
    <MediaPicker
      :open="pickerOpen && !full"
      :endpoint="endpoint"
      :exclude="usedIds"
      multiple
      @select="add"
      @close="pickerOpen = false"
    />
    <ImageEditor
      :open="Boolean(editing)"
      :media="editing"
      :endpoint="endpoint"
      :busy="editBusy"
      :error="editError"
      @close="imageEdit.close"
      @save="imageEdit.save"
    />

    <p class="sr-only" aria-live="polite">{{ status }}</p>
  </section>
</template>

<style scoped>
.gallery-editor {
  display: grid;
  gap: var(--space-4);
  padding-top: var(--space-5);
  border-top: 1.5px solid var(--color-line-strong);
}

header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
}

h3 {
  font-size: var(--text-lg);
  font-weight: var(--weight-bold);
}

header p,
.empty,
.muted {
  color: var(--color-muted);
  font-size: var(--text-sm);
}

.count {
  flex: none;
  padding: 2px 10px;
  border-radius: var(--radius-pill);
  background: var(--color-surface-2);
  font-size: var(--text-xs);
  font-weight: var(--weight-bold);
}

.count.full {
  background: var(--color-accent-lime);
  color: var(--palette-dark);
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 13rem), 1fr));
  gap: var(--space-3);
  padding: 0;
  margin: 0;
  list-style: none;
}

.item {
  position: relative;
  display: grid;
  align-content: start;
  gap: var(--space-2);
  padding: var(--space-2);
  border: 1.5px solid var(--color-line-strong);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
}

.item :deep(.media-image) {
  border-radius: var(--radius-lg);
}

.no {
  position: absolute;
  top: var(--space-3);
  left: var(--space-3);
  display: grid;
  place-items: center;
  min-width: 26px;
  height: 26px;
  padding: 0 6px;
  border-radius: var(--radius-pill);
  background: var(--palette-dark);
  color: var(--palette-lime);
  font-size: var(--text-xs);
  font-weight: var(--weight-bold);
}

.caption .inp {
  width: 100%;
  padding: 8px 12px;
  border: 1.5px solid var(--color-line-strong);
  border-radius: var(--radius-md);
  background: var(--color-bg);
  color: var(--color-ink);
  font: inherit;
  font-size: var(--text-sm);
}

.caption .inp:focus {
  outline: none;
  border-color: var(--color-ink);
}

.caption .inp[aria-invalid='true'] {
  border-color: var(--color-danger);
}

.actions {
  display: flex;
  gap: var(--space-1);
}

.icon,
.remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 32px;
  border: 1.5px solid var(--color-line-strong);
  border-radius: var(--radius-pill);
  background: var(--color-bg);
  color: var(--color-ink);
  font: inherit;
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
  cursor: pointer;
}

.icon {
  width: 32px;
}

@media (pointer: coarse) {
  .icon,
  .remove {
    height: 44px;
  }

  .icon {
    width: 44px;
  }
}

/* Panah kiri/kanan = naik/turun dalam urutan grid. */
.remove {
  margin-left: auto;
  padding: 0 12px;
}

.remove:hover {
  border-color: var(--color-danger);
  color: var(--color-danger);
}

:is(.icon, .remove):is(:disabled, [aria-disabled='true']):not([aria-busy='true']) {
  color: var(--disabled-icon);
}

.err {
  color: var(--color-danger);
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
}

.limit {
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-lg);
  background: var(--color-surface-2);
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
}

.add {
  display: grid;
  gap: var(--space-3);
}

.pick {
  justify-self: start;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
</style>
