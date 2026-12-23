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
      <h1>Tampilan situs</h1>
    </header>

    <div class="leaf">
      <UiState
        :loading="loading || (!data && !error)"
        :error="error"
        :rows="5"
        error-title="Gagal memuat daftar halaman"
        @retry="load"
      >
        <ul class="plain-list pages">
          <li v-for="row in rows" :key="row.key" class="line-item">
            <RouterLink
              :to="{ name: 'admin-page-edit', params: { key: row.key } }"
              class="line card"
            >
              <span class="line-text">
                <b>{{ row.label }}</b>
                <small>{{ row.description }}</small>
              </span>
              <span class="meta">
                <StatusBadge kind="page" :status="row.status" />
                <small v-if="row.scheduledAt" class="when">Terbit {{ row.scheduledAt }}</small>
                <small v-else-if="row.updatedAt">
                  {{ row.updatedAt
                  }}<template v-if="row.updatedBy"> · {{ row.updatedBy }}</template>
                </small>
              </span>
              <AppIcon name="chevR" :size="18" class="go" />
            </RouterLink>
          </li>
        </ul>
      </UiState>
    </div>
  </section>
</template>

<style scoped>
.line-item:first-child > .line {
  border-radius: 19px 19px 0 0;
}

.meta {
  display: grid;
  flex: none;
  width: 220px;
  line-height: 1.4;
}

.meta small {
  color: var(--color-muted);
  font-size: var(--text-xs);
}

.go {
  flex: none;
  color: var(--color-muted);
}

@media (max-width: 860px) {
  .line.card.card {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 4px 14px;
  }

  .meta {
    grid-row: 2;
    width: auto;
  }

  .go {
    grid-row: 1 / span 2;
    grid-column: 2;
    align-self: center;
  }
}
</style>
