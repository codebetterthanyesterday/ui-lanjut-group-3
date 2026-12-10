<script setup>
/**
 * Logo organisasi kecil di linimasa pengalaman (E10-06).
 * Logo dari Media tampil utuh (contain) di atas latar netral; bila kosong atau gagal dimuat,
 * placeholder berupa kotak bernada tone anggota dengan inisial organisasi (gaya MemberInitials).
 *
 * Props: logo ({ url, alt } | null), org (nama organisasi), tone (blue | sage | lime)
 */
import { computed } from 'vue'
import MediaImage from '@/components/MediaImage.vue'

const props = defineProps({
  logo: { type: Object, default: null },
  org: { type: String, default: '' },
  tone: { type: String, default: 'blue' },
})

/** Inisial 1-2 huruf: huruf pertama dua kata bermakna pertama, mis. "Lab RPL" -> "LR". */
const initials = computed(() => {
  const words = props.org
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
  const letters = words.slice(0, 2).map((word) => word[0].toUpperCase())
  return letters.join('') || '?'
})
const toneClass = computed(() =>
  ['blue', 'sage', 'lime'].includes(props.tone) ? props.tone : 'blue',
)
</script>

<template>
  <span class="org-logo" :class="toneClass">
    <MediaImage :src="logo?.url || ''" :alt="logo?.alt || org" fit="contain" :tone="toneClass">
      <template #placeholder>
        <span class="initials" :aria-label="org || undefined" role="img">{{ initials }}</span>
      </template>
    </MediaImage>
  </span>
</template>

<style scoped>
.org-logo {
  --size: 44px;
  position: relative;
  display: block;
  flex: none;
  width: var(--size);
  height: var(--size);
  border-radius: var(--radius-md);
  border: 1px solid var(--color-line);
  /* Latar netral untuk logo transparan, terang di kedua tema supaya logo gelap tetap terbaca. */
  background: var(--palette-white);
  overflow: hidden;
}

.org-logo :deep(img) {
  padding: 4px;
}

.initials {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: var(--tone);
  color: var(--palette-dark);
  font-weight: var(--weight-black);
  font-size: calc(var(--size) * 0.4);
  letter-spacing: -0.04em;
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
