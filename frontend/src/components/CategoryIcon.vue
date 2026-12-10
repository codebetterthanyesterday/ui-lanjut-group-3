<script setup>
/**
 * Ikon kategori proyek (E10-07): gambar dari Media, atau placeholder bulat bernada palet
 * prototype dengan huruf awal kategori bila kosong/gagal dimuat (konsisten dengan OrgLogo).
 *
 * Props: icon ({ url, alt } | null), name (nama kategori), slug (penentu warna placeholder)
 */
import { computed } from 'vue'
import MediaImage from '@/components/MediaImage.vue'

const props = defineProps({
  icon: { type: Object, default: null },
  name: { type: String, default: '' },
  slug: { type: String, default: '' },
})

const TONES = ['blue', 'sage', 'lime']
// Warna tetap per kategori (dari slug), supaya chip yang sama selalu bernada sama.
const tone = computed(() => {
  let n = 0
  for (const ch of props.slug || props.name) n = (n * 31 + ch.charCodeAt(0)) % 997
  return TONES[n % TONES.length]
})
const letter = computed(() => props.name.trim().charAt(0).toUpperCase() || '?')
</script>

<template>
  <span class="cat-icon" :class="tone" aria-hidden="true">
    <MediaImage :src="icon?.url || ''" alt="" fit="contain" :tone="tone">
      <template #placeholder>
        <!-- Huruf lewat CSS: ikon dekoratif, jadi tidak ikut terbaca/teks tombol. -->
        <span class="letter" :data-letter="letter"></span>
      </template>
    </MediaImage>
  </span>
</template>

<style scoped>
/* Dekoratif: nama kategori selalu tampil sebagai teks di sebelahnya. */
.cat-icon {
  --size: 22px;
  position: relative;
  display: inline-block;
  flex: none;
  width: var(--size);
  height: var(--size);
  border-radius: 50%;
  overflow: hidden;
  background: var(--palette-white);
  vertical-align: middle;
}

.cat-icon :deep(img) {
  padding: 2px;
}

.letter {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: var(--tone);
  color: var(--palette-dark);
  font-weight: var(--weight-black);
  font-size: calc(var(--size) * 0.5);
  line-height: 1;
}

.letter::before {
  content: attr(data-letter);
}

.blue {
  --tone: var(--palette-blue);
}

.sage {
  --tone: var(--palette-sage);
}

.lime {
  --tone: var(--palette-lime);
}
</style>
