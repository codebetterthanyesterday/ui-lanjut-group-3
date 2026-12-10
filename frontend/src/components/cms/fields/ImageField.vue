<script setup>
// Isian gambar CMS (E9-22): unggah lewat ImageUploader (E4-04) ke Media, atau tempel URL
// (gambar lama, folder public, atau URL dari halaman Media).
// Konten halaman tetap { url, alt } sesuai PageContentRules::image di backend, sedangkan
// ImageUploader memakai { id, url, alt_text }. Komponen ini menerjemahkan keduanya.
import { computed } from 'vue'
import ImageUploader from '@/components/ImageUploader.vue'

defineProps({
  field: { type: Object, required: true },
  id: { type: String, required: true },
  invalid: { type: Boolean, default: false },
  describedBy: { type: String, default: undefined },
})
const model = defineModel({ type: Object, default: () => ({ url: '', alt: '' }) })

/** Hanya URL http(s) atau jalur situs (/...) yang ditampilkan sebagai gambar. */
const SAFE_URL = /^(https?:\/\/|\/(?!\/))\S+$/i

const url = computed({
  get: () => model.value?.url ?? '',
  set: (value) => (model.value = { ...model.value, url: value.trim() }),
})
const alt = computed(() => model.value?.alt ?? '')
const safeUrl = computed(() => (SAFE_URL.test(url.value) ? url.value : ''))

// Sengaja tanpa `id` media: tombol Hapus di ImageUploader hanya mengosongkan isian dan tidak
// menghapus berkas di Media, karena versi terbit atau revisi lama mungkin masih memakainya.
const uploaderValue = computed({
  get: () => ({ url: safeUrl.value, alt_text: alt.value }),
  set: (value) => {
    if (!value) {
      model.value = { url: '', alt: alt.value }
      return
    }
    // Perubahan alt saja membawa url yang sama: pertahankan url asli apa adanya.
    const nextUrl = value.url === safeUrl.value ? url.value : (value.url ?? '')
    model.value = { url: nextUrl, alt: value.alt_text ?? '' }
  },
})
</script>

<template>
  <div class="image-field">
    <ImageUploader v-model="uploaderValue" :label="field.label" />
    <div class="manual">
      <label :for="id">Atau tempel URL gambar</label>
      <input
        :id="id"
        v-model.lazy="url"
        class="inp"
        type="url"
        placeholder="https://... atau /images/foto.jpg"
        :aria-invalid="invalid"
        :aria-describedby="describedBy"
      />
    </div>
  </div>
</template>

<style scoped>
.image-field {
  display: grid;
  gap: var(--space-3);
}

.manual {
  display: grid;
  gap: var(--space-1);
}

.manual label {
  color: var(--color-muted);
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
}
</style>
