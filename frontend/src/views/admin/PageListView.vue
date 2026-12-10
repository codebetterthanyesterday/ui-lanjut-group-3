<script setup>
/**
 * Daftar halaman pengunjung yang bisa diubah dari CMS Tampilan (E9-11).
 * Status tiap halaman: Bawaan (belum pernah diubah), Terbit, Ada draf belum terbit, atau
 * Terjadwal (draf akan terbit otomatis, E9-21).
 */
import { computed, onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import UiState from '@/components/UiState.vue'
import { useApi } from '@/composables/useApi'
import { PAGES } from '@/content'

const { data, error, loading, get } = useApi()
const load = () => get('/admin/pages')
onMounted(load)

const records = computed(() =>
  Object.fromEntries((data.value?.data ?? []).map((record) => [record.key, record])),
)

const DATE = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })

function pageStatus(record) {
  if (record?.has_draft && record?.scheduled_at) return 'scheduled'
  if (record?.has_draft) return 'draft'
  if (record?.published_at) return 'published'
  return 'default'
}

const rows = computed(() =>
  PAGES.map((page) => {
    const record = records.value[page.key]
    return {
      ...page,
      status: pageStatus(record),
      updatedAt: record?.updated_at ? DATE.format(new Date(record.updated_at)) : null,
      updatedBy: record?.updated_by ?? null,
      scheduledAt:
        record?.has_draft && record?.scheduled_at
          ? DATE.format(new Date(record.scheduled_at))
          : null,
    }
  }),
)
</script>

<template>
  <section class="page">
    <header class="ahead">
      <div>
        <small>Konten</small>
        <h1>Tampilan situs</h1>
        <p>Ubah teks, daftar, gambar, dan navigasi setiap halaman pengunjung.</p>
      </div>
    </header>

    <UiState
      :loading="loading || (!data && !error)"
      :error="error"
      :rows="5"
      error-title="Gagal memuat daftar halaman"
      @retry="load"
    >
      <ul class="pages">
        <li v-for="row in rows" :key="row.key">
          <RouterLink :to="{ name: 'admin-page-edit', params: { key: row.key } }" class="card">
            <div class="main">
              <h2>{{ row.label }}</h2>
              <p>{{ row.description }}</p>
            </div>
            <div class="meta">
              <StatusBadge kind="page" :status="row.status" />
              <small v-if="row.scheduledAt" class="when">Terbit {{ row.scheduledAt }}</small>
              <small v-if="row.updatedAt">
                {{ row.updatedAt }}<template v-if="row.updatedBy"> · {{ row.updatedBy }}</template>
              </small>
            </div>
            <AppIcon name="arrowR" :size="20" class="go" />
          </RouterLink>
        </li>
      </ul>
    </UiState>
  </section>
</template>

<style scoped>
.ahead {
  padding-bottom: var(--space-4);
  border-bottom: 1.5px solid var(--color-ink);
  margin-bottom: var(--space-5);
}

.ahead small {
  font-weight: 700;
  color: var(--color-muted);
}

.ahead h1 {
  font-size: clamp(36px, 5vw, 64px);
  font-weight: var(--weight-black);
  letter-spacing: -0.05em;
  line-height: 0.92;
  margin-top: 6px;
}

.ahead p {
  color: var(--color-muted);
  margin-top: var(--space-2);
  font-weight: var(--weight-semibold);
}

.pages {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: var(--space-3);
}

.card {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: center;
  gap: var(--space-4);
  padding: var(--space-4) var(--space-5);
  border-radius: var(--radius-2xl);
  border: 1.5px solid var(--color-line-strong);
  background: var(--color-surface);
  color: inherit;
  text-decoration: none;
  transition:
    border-color var(--duration-fast),
    transform var(--duration-fast);
}

.card:hover,
.card:focus-visible {
  border-color: var(--color-ink);
  transform: translateY(-1px);
}

.main h2 {
  font-size: var(--text-xl);
  font-weight: var(--weight-bold);
}

.main p {
  color: var(--color-muted);
  font-size: var(--text-sm);
  margin-top: 4px;
}

.meta {
  display: grid;
  justify-items: end;
  gap: 4px;
  text-align: right;
}

.meta small {
  color: var(--color-muted);
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
}

@media (max-width: 640px) {
  .card {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .meta {
    grid-column: 1;
    justify-items: start;
    text-align: left;
  }

  .go {
    grid-row: 1;
    grid-column: 2;
  }
}
</style>
