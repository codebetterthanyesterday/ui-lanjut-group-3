<script setup>
/**
 * Pratinjau hasil pencarian untuk seksi SEO di editor (E9-16).
 * Memakai aturan yang sama dengan judul tab di router (resolveSeo), jadi yang tampil
 * di sini sama dengan yang dipasang di <title> dan <meta name="description">.
 */
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { usePageContent } from '@/composables/usePageContent'
import { resolveSeo } from '@/router/title'

const props = defineProps({
  pageKey: { type: String, required: true },
  route: { type: String, default: '' },
  /** Isian form editor saat ini (belum tentu tersimpan). */
  content: { type: Object, required: true },
})

const TITLE_MAX = 60
const DESC_MIN = 120
const DESC_MAX = 160

const router = useRouter()
// Halaman Global adalah bawaan seluruh situs; halaman lain jatuh ke Global yang terbit.
const { content: publishedGlobal } = usePageContent('global')
const global = computed(() => (props.pageKey === 'global' ? props.content : publishedGlobal.value))

const DETAIL_PATHS = {
  'member-detail': '/team/slug-anggota',
  'project-detail': '/projects/slug-karya',
}

const route = computed(() => {
  if (props.pageKey === 'global') return router.resolve({ name: 'home' })
  if (!props.route || props.pageKey === 'not-found') return null
  return router.resolve(DETAIL_PATHS[props.pageKey] ?? { name: props.route })
})

const seo = computed(() =>
  resolveSeo({
    routeTitle: route.value?.meta.title ?? '',
    page: props.pageKey === 'global' ? null : props.content,
    global: global.value,
  }),
)

const url = computed(() => {
  const origin = typeof window === 'undefined' ? '' : window.location.host
  const path = route.value?.path ?? '/halaman-yang-tidak-ada'
  return [origin, ...path.split('/').filter(Boolean)].join(' › ')
})

const titleLength = computed(() => seo.value.title.length)
const descLength = computed(() => seo.value.description.length)

const titleNote = computed(() =>
  titleLength.value > TITLE_MAX
    ? `Judul ${titleLength.value} karakter, kemungkinan terpotong (ideal maksimal ${TITLE_MAX}).`
    : `Judul ${titleLength.value} karakter, pas (ideal maksimal ${TITLE_MAX}).`,
)
const descState = computed(() => {
  if (descLength.value < DESC_MIN) return 'short'
  if (descLength.value > DESC_MAX) return 'long'
  return 'ok'
})
const descNote = computed(
  () =>
    ({
      short: `Deskripsi ${descLength.value} karakter, masih pendek (ideal ${DESC_MIN} sampai ${DESC_MAX}).`,
      long: `Deskripsi ${descLength.value} karakter, kemungkinan terpotong (ideal ${DESC_MIN} sampai ${DESC_MAX}).`,
      ok: `Deskripsi ${descLength.value} karakter, pas (ideal ${DESC_MIN} sampai ${DESC_MAX}).`,
    })[descState.value],
)
</script>

<template>
  <div class="seo-preview">
    <small class="kicker">Pratinjau hasil pencarian</small>
    <div class="result" aria-label="Pratinjau hasil pencarian">
      <span class="url">{{ url }}</span>
      <b class="title">{{ seo.title }}</b>
      <p class="desc">{{ seo.description }}</p>
    </div>
    <ul class="notes">
      <li :class="{ warn: titleLength > TITLE_MAX }">{{ titleNote }}</li>
      <li :class="{ warn: descState !== 'ok' }">{{ descNote }}</li>
    </ul>
  </div>
</template>

<style scoped>
.seo-preview {
  display: grid;
  gap: var(--space-2);
}

.kicker {
  font-size: var(--text-xs);
  font-weight: var(--weight-bold);
  color: var(--color-muted);
}

.result {
  display: grid;
  gap: 4px;
  max-width: 600px;
  padding: var(--space-4);
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-line);
  background: var(--color-bg);
}

.url {
  font-size: var(--text-xs);
  color: var(--color-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Mesin pencari memotong judul satu baris dan deskripsi dua baris. */
.title {
  font-size: var(--text-lg);
  font-weight: var(--weight-semibold);
  color: var(--color-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.desc {
  font-size: var(--text-sm);
  color: var(--color-muted);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.notes {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 2px;
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
  color: var(--color-muted);
}

.notes .warn {
  color: var(--color-danger);
}
</style>
