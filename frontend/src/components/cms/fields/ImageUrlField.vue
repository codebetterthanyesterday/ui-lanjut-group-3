<script setup>
// Gambar lewat URL + teks alternatif. Kontrak v-model { url, alt } sama dengan ImageUploader
// (E4-04), jadi setelah E4-04 merged cukup ganti satu baris di fields/index.js.
import { computed } from 'vue'

defineProps({
  field: { type: Object, required: true },
  id: { type: String, required: true },
  invalid: { type: Boolean, default: false },
  describedBy: { type: String, default: undefined },
})
const model = defineModel({ type: Object, default: () => ({ url: '', alt: '' }) })

const url = computed({
  get: () => model.value?.url ?? '',
  set: (value) => (model.value = { ...model.value, url: value }),
})
const alt = computed({
  get: () => model.value?.alt ?? '',
  set: (value) => (model.value = { ...model.value, alt: value }),
})
const previewable = computed(() => /^(https?:\/\/|\/(?!\/))\S+$/i.test(url.value))
</script>

<template>
  <div class="image-field">
    <div class="thumb" aria-hidden="true">
      <img v-if="previewable" :src="url" alt="" />
      <span v-else>Belum ada gambar</span>
    </div>
    <div class="inputs">
      <input
        :id="id"
        v-model="url"
        class="inp"
        type="url"
        placeholder="https://... atau /images/foto.jpg"
        :aria-invalid="invalid"
        :aria-describedby="describedBy"
      />
      <input
        v-model="alt"
        class="inp"
        type="text"
        maxlength="200"
        placeholder="Teks alternatif: apa isi gambarnya?"
        aria-label="Teks alternatif gambar"
      />
    </div>
  </div>
</template>

<style scoped>
.image-field {
  display: grid;
  grid-template-columns: 112px minmax(0, 1fr);
  gap: var(--space-3);
  align-items: start;
}

.thumb {
  aspect-ratio: 1;
  border-radius: var(--radius-lg);
  border: 1.5px dashed var(--color-line-strong);
  display: grid;
  place-items: center;
  overflow: hidden;
  color: var(--color-muted);
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
  text-align: center;
  padding: var(--space-2);
}

.thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.inputs {
  display: grid;
  gap: var(--space-2);
}
</style>
