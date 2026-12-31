<script setup>
/**
 * Panel samping riwayat revisi satu halaman (E9-15, Modul 3 & 6).
 * Menampilkan versi terbit terakhir (waktu + penerbit). Tombol Pulihkan tidak langsung
 * menerbitkan: induk mengisi draf dari revisi itu, lalu menampilkan toast Urungkan.
 *
 * Bandingkan (E9-20): tampilkan hanya isian yang berbeda antara revisi dan draf sekarang
 * (sebelum/sesudah), dihitung lewat `computed`, dan setiap isian bisa dipulihkan sendiri.
 *
 * Props : pageKey, published (konten yang sedang terbit), busy (editor sedang bekerja),
 *         current (isi form editor sekarang)
 * Emit  : restore(revision), restore-field({ path, value, label }), close
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import UiState from '@/components/UiState.vue'
import { useDialogFocus } from '@/composables/useDialogFocus'
import { usePageRevisions } from '@/composables/usePageRevisions'
import { getPage } from '@/content'
import { compareContent, formatValue } from '@/content/compare'
import { clone, isEqual } from '@/content/diff'

const props = defineProps({
  pageKey: { type: String, required: true },
  published: { type: Object, default: () => ({}) },
  busy: { type: Boolean, default: false },
  current: { type: Object, default: () => ({}) },
})
const emit = defineEmits(['restore', 'restore-field', 'close'])

const { revisions, loading, loaded, error, load } = usePageRevisions(props.pageKey)

const DATE = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
const formatDate = (iso) => (iso ? DATE.format(new Date(iso)) : 'Waktu tidak diketahui')

// Revisi terbaru yang isinya sama dengan versi terbit saat ini diberi tanda "Sedang terbit".
const liveId = computed(
  () => revisions.value.find((rev) => isEqual(rev.content ?? {}, props.published ?? {}))?.id,
)

/** Revisi yang isinya sudah sama dengan form: memulihkannya tidak mengubah apa pun. */
const sameAsCurrent = computed(
  () =>
    new Set(
      revisions.value
        .filter((rev) => !compareContent(props.pageKey, rev.content, props.current).length)
        .map((rev) => rev.id),
    ),
)

const panel = ref(null)
const { enter, leave, focusFirst, focusLast } = useDialogFocus(panel)

// ---- Bandingkan (E9-20) ----
const sections = getPage(props.pageKey).sections
const comparing = ref(null) // { revision, number } | null
const backButton = ref(null)

const differences = computed(() =>
  comparing.value
    ? compareContent(props.pageKey, comparing.value.revision.content, props.current)
    : [],
)

async function openCompare(revision, number) {
  comparing.value = { revision, number }
  await nextTick()
  backButton.value?.focus()
}

async function closeCompare() {
  const number = comparing.value?.number
  comparing.value = null
  await nextTick()
  panel.value?.querySelector(`[data-compare="${number}"]`)?.focus()
}

function restoreField(row) {
  emit('restore-field', { path: row.path, value: clone(row.before), label: row.label })
}

function onKey(event) {
  if (event.key !== 'Escape') return
  // Esc di tampilan Bandingkan kembali ke riwayat dulu, baru menutup panel.
  if (comparing.value) closeCompare()
  else emit('close')
}

onMounted(() => {
  load()
  window.addEventListener('keydown', onKey)
  enter()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  leave()
})
</script>

<template>
  <div class="scrim" @click.self="emit('close')">
    <span class="sr-only" tabindex="0" data-focus-guard @focus="focusLast"></span>
    <aside
      ref="panel"
      class="panel"
      :class="{ wide: comparing }"
      role="dialog"
      aria-modal="true"
      aria-labelledby="revision-title"
      tabindex="-1"
    >
      <header>
        <div>
          <h2 id="revision-title">Riwayat revisi</h2>
          <p>
            Setiap kali diterbitkan, versinya tersimpan di sini (20 terakhir). Memulihkan hanya
            mengisi draf, jadi pengunjung belum melihatnya sampai Anda menerbitkan lagi.
          </p>
        </div>
        <button type="button" class="close" aria-label="Tutup riwayat" @click="emit('close')">
          <AppIcon name="x" :size="18" />
        </button>
      </header>

      <section v-if="comparing" class="compare-view" aria-labelledby="compare-title">
        <button ref="backButton" type="button" class="back" @click="closeCompare">
          <AppIcon name="arrowL" :size="16" />
          Kembali ke riwayat
        </button>
        <div class="compare-head">
          <h3 id="compare-title">Revisi {{ comparing.number }} vs draf sekarang</h3>
          <p v-if="differences.length" aria-live="polite">
            {{ differences.length }} isian berbeda. Memulihkan satu isian hanya mengubah form;
            simpan draf untuk menyimpannya.
          </p>
        </div>

        <div v-if="!differences.length" class="same" role="status">
          <AppIcon name="check" :size="22" />
          <b>Tidak ada perbedaan</b>
          <p>
            Isi revisi {{ comparing.number }} sama dengan draf sekarang, jadi tidak ada yang perlu
            dipulihkan.
          </p>
        </div>

        <ul v-else class="diffs">
          <li v-for="row in differences" :key="row.path" :data-path="row.path">
            <p class="where">
              <template v-if="row.label !== row.sectionLabel">
                <span>{{ row.sectionLabel }}</span>
                <AppIcon name="chevR" :size="14" />
              </template>
              <b>{{ row.label }}</b>
            </p>
            <div class="versions">
              <div class="version before">
                <small>Revisi</small>
                <p>{{ formatValue(row.before, sections) }}</p>
              </div>
              <div class="version after">
                <small>Sekarang</small>
                <p>{{ formatValue(row.after, sections) }}</p>
              </div>
            </div>
            <AppButton
              variant="soft"
              size="sm"
              icon="history"
              class="restore-field"
              :disabled="busy"
              :aria-label="`Pulihkan isian ini: ${row.label}`"
              @click="restoreField(row)"
            >
              Pulihkan isian ini
            </AppButton>
          </li>
        </ul>

        <AppButton
          v-if="differences.length"
          variant="ghost"
          icon="history"
          class="restore-all"
          :disabled="busy"
          @click="emit('restore', comparing.revision)"
        >
          Pulihkan semua
        </AppButton>
      </section>

      <UiState
        v-else
        :loading="loading && !loaded"
        :error="error"
        :empty="loaded && !revisions.length"
        :rows="4"
        error-title="Gagal memuat riwayat"
        empty-title="Belum ada revisi"
        empty-text="Revisi pertama muncul setelah halaman ini diterbitkan."
        empty-icon="history"
        @retry="load"
      >
        <ol class="list">
          <li v-for="(rev, index) in revisions" :key="rev.id" :class="{ live: rev.id === liveId }">
            <div class="meta">
              <b>
                Revisi {{ revisions.length - index }}
                <span v-if="rev.id === liveId" class="tag">Sedang terbit</span>
              </b>
              <time :datetime="rev.published_at">{{ formatDate(rev.published_at) }}</time>
              <small>oleh {{ rev.published_by ?? 'admin yang sudah dihapus' }}</small>
            </div>
            <div class="row-actions">
              <AppButton
                variant="ghost"
                size="sm"
                icon="compare"
                class="compare"
                :data-compare="revisions.length - index"
                :aria-label="`Bandingkan revisi ${revisions.length - index} dengan draf sekarang`"
                @click="openCompare(rev, revisions.length - index)"
              >
                Bandingkan
              </AppButton>
              <AppButton
                variant="soft"
                size="sm"
                icon="history"
                class="restore"
                :disabled="busy || sameAsCurrent.has(rev.id)"
                :disabled-reason="busy ? '' : 'Isi revisi ini sama dengan draf sekarang.'"
                :aria-label="`Pulihkan revisi ${revisions.length - index} ke draf`"
                @click="emit('restore', rev)"
              >
                Pulihkan
              </AppButton>
            </div>
          </li>
        </ol>
      </UiState>
    </aside>
    <span class="sr-only" tabindex="0" data-focus-guard @focus="focusFirst"></span>
  </div>
</template>

<style scoped>
.scrim {
  position: fixed;
  inset: 0;
  z-index: var(--z-modal);
  display: flex;
  justify-content: flex-end;
  background: var(--color-scrim);
}

.panel {
  display: grid;
  align-content: start;
  gap: var(--space-4);
  width: min(26rem, 100%);
  height: 100%;
  overflow: auto;
  padding: var(--space-5);
  background: var(--color-bg);
  color: var(--color-ink);
  box-shadow: var(--shadow-sheet);
  animation: slide-in var(--duration-base) var(--ease-out);
}

.panel:focus {
  outline: none;
}

header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
}

h2 {
  font-size: var(--text-2xl);
  font-weight: var(--weight-black);
  letter-spacing: -0.04em;
}

header p {
  margin-top: var(--space-2);
  color: var(--color-muted);
  font-size: var(--text-sm);
}

.close {
  display: grid;
  place-items: center;
  flex: none;
  width: 36px;
  height: 36px;
  border: 1.5px solid var(--color-line-strong);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  color: var(--color-ink);
  cursor: pointer;
}

.list {
  display: grid;
  gap: var(--space-3);
  padding: 0;
  margin: 0;
  list-style: none;
}

.list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-4);
  border: 1.5px solid var(--color-line-strong);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--space-2);
}

.list li.live {
  border-color: var(--color-ink);
}

.meta {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.meta b {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  font-weight: var(--weight-bold);
}

.meta time {
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
}

.meta small {
  color: var(--color-muted);
  font-size: var(--text-xs);
}

.tag {
  padding: 2px 8px;
  border-radius: var(--radius-pill);
  background: var(--color-accent-lime);
  color: var(--palette-dark);
  font-size: var(--text-xs);
  font-weight: var(--weight-bold);
}

.panel.wide {
  width: min(40rem, 100%);
}

/* ---- Bandingkan (E9-20) ---- */
.compare-view {
  display: grid;
  gap: var(--space-4);
}

.back {
  display: inline-flex;
  align-items: center;
  justify-self: start;
  gap: var(--space-2);
  padding: 6px 12px 6px 8px;
  border: 1.5px solid var(--color-line-strong);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  color: var(--color-ink);
  font: inherit;
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
  cursor: pointer;
}

.back:hover {
  border-color: var(--color-ink);
}

.compare-head h3 {
  font-size: var(--text-lg);
  font-weight: var(--weight-bold);
}

.compare-head p {
  margin-top: var(--space-1);
  color: var(--color-muted);
  font-size: var(--text-sm);
}

.same {
  display: grid;
  justify-items: center;
  gap: var(--space-2);
  padding: var(--space-6) var(--space-4);
  border: 1.5px dashed var(--color-line-strong);
  border-radius: var(--radius-xl);
  text-align: center;
}

.same p {
  max-width: 28ch;
  color: var(--color-muted);
  font-size: var(--text-sm);
}

.diffs {
  display: grid;
  gap: var(--space-3);
  padding: 0;
  margin: 0;
  list-style: none;
}

.diffs li {
  display: grid;
  gap: var(--space-3);
  padding: var(--space-4);
  border: 1.5px solid var(--color-line-strong);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
}

.where {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1);
  font-size: var(--text-sm);
}

.where span {
  color: var(--color-muted);
  font-weight: var(--weight-semibold);
}

.where b {
  font-weight: var(--weight-bold);
}

.versions {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr));
  gap: var(--space-2);
}

.version {
  display: grid;
  align-content: start;
  gap: var(--space-1);
  min-width: 0;
  padding: var(--space-3);
  border-radius: var(--radius-lg);
  background: var(--color-surface-2);
}

.version.before {
  border: 1.5px dashed var(--color-line-strong);
}

.version.after {
  border: 1.5px solid var(--color-ink);
}

.version small {
  color: var(--color-muted);
  font-size: var(--text-xs);
  font-weight: var(--weight-bold);
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.version p {
  font-size: var(--text-sm);
  overflow-wrap: anywhere;
  white-space: pre-line;
}

.restore-field {
  justify-self: start;
}

.restore-all {
  justify-self: start;
}

@media (max-width: 480px) {
  .list li {
    flex-direction: column;
    align-items: stretch;
  }

  .row-actions {
    justify-content: flex-start;
  }
}

@keyframes slide-in {
  from {
    transform: translateX(24px);
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .panel {
    animation: none;
  }
}
</style>
