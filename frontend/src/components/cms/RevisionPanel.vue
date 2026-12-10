<script setup>
/**
 * Panel samping riwayat revisi satu halaman (E9-15, Modul 3 & 6).
 * Menampilkan versi terbit terakhir (waktu + penerbit). Tombol Pulihkan tidak langsung
 * menerbitkan: induk mengisi draf dari revisi itu, lalu menampilkan toast Urungkan.
 *
 * Props : pageKey, published (konten yang sedang terbit), busy (editor sedang bekerja)
 * Emit  : restore(revision), close
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import UiState from '@/components/UiState.vue'
import { usePageRevisions } from '@/composables/usePageRevisions'
import { isEqual } from '@/content/diff'

const props = defineProps({
  pageKey: { type: String, required: true },
  published: { type: Object, default: () => ({}) },
  busy: { type: Boolean, default: false },
})
const emit = defineEmits(['restore', 'close'])

const { revisions, loading, loaded, error, load } = usePageRevisions(props.pageKey)

const DATE = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
const formatDate = (iso) => (iso ? DATE.format(new Date(iso)) : 'Waktu tidak diketahui')

// Revisi terbaru yang isinya sama dengan versi terbit saat ini diberi tanda "Sedang terbit".
const liveId = computed(
  () => revisions.value.find((rev) => isEqual(rev.content ?? {}, props.published ?? {}))?.id,
)

const panel = ref(null)

function onKey(event) {
  if (event.key === 'Escape') emit('close')
}

onMounted(() => {
  load()
  window.addEventListener('keydown', onKey)
  panel.value?.focus({ preventScroll: true })
})

onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="scrim" @click.self="emit('close')">
    <aside
      ref="panel"
      class="panel"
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

      <UiState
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
            <AppButton
              variant="soft"
              icon="history"
              class="restore"
              :disabled="busy"
              :aria-label="`Pulihkan revisi ${revisions.length - index} ke draf`"
              @click="emit('restore', rev)"
            >
              Pulihkan
            </AppButton>
          </li>
        </ol>
      </UiState>
    </aside>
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
