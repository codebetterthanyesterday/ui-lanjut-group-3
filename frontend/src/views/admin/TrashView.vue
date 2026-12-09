<script setup>
import { computed, onMounted, ref } from 'vue'
import AppButton from '@/components/AppButton.vue'
import AppModal from '@/components/AppModal.vue'
import CategoryFilter from '@/components/CategoryFilter.vue'
import UiState from '@/components/UiState.vue'
import AdminTable from '@/components/admin/AdminTable.vue'
import { useApi } from '@/composables/useApi'
import { useMessages } from '@/composables/useMessages'
import { useToast } from '@/composables/useToast'

const { toast } = useToast()
const { loadUnreadCount } = useMessages()
const listApi = useApi()
const actionApi = useApi()

const typeFilter = ref('all')
const busyKey = ref('')
const forceDeleteTarget = ref(null)

const items = computed(() => listApi.data.value?.data ?? [])
const counts = computed(
  () =>
    listApi.data.value?.counts ?? {
      all: items.value.length,
      message: 0,
      project: 0,
      member: 0,
    },
)
const loaded = computed(() => listApi.data.value !== null)

const typeOptions = computed(() => [
  { value: 'all', label: 'Semua', count: counts.value.all },
  { value: 'message', label: 'Pesan', count: counts.value.message },
  { value: 'project', label: 'Proyek', count: counts.value.project },
  { value: 'member', label: 'Anggota', count: counts.value.member },
])

const filteredItems = computed(() =>
  typeFilter.value === 'all'
    ? items.value
    : items.value.filter((item) => item.type === typeFilter.value),
)

const columns = [
  { key: 'title', label: 'Item' },
  { key: 'type', label: 'Jenis' },
  { key: 'deleted_at', label: 'Dihapus pada' },
  { key: 'actions', label: 'Aksi', align: 'right' },
]

function formatDate(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function load() {
  return listApi.get('/admin/trash')
}

async function handleRestore(item) {
  const key = `${item.type}-${item.id}`
  busyKey.value = key
  const res = await actionApi.post(`/admin/trash/${item.type}/${item.id}/restore`)
  busyKey.value = ''

  if (!res) {
    toast(actionApi.error.value?.message || 'Gagal memulihkan data', { bad: true })
    return
  }

  toast(`"${item.title}" dipulihkan`)
  await load()
  if (item.type === 'message') {
    await loadUnreadCount()
  }
}

async function confirmForceDelete() {
  const target = forceDeleteTarget.value
  if (!target) return
  forceDeleteTarget.value = null

  const key = `${target.type}-${target.id}`
  busyKey.value = key
  await actionApi.del(`/admin/trash/${target.type}/${target.id}`)
  busyKey.value = ''

  if (actionApi.error.value) {
    toast(actionApi.error.value?.message || 'Gagal menghapus permanen', { bad: true })
    return
  }

  toast(`"${target.title}" dihapus permanen`)
  await load()
}

onMounted(load)
</script>

<template>
  <section class="page">
    <header class="ahead">
      <div>
        <small>Arsip hapus</small>
        <h1>Tempat sampah</h1>
        <p>Item yang dihapus sementara (proyek, anggota, pesan) dapat dipulihkan di sini.</p>
      </div>
      <AppButton :to="{ name: 'admin-messages' }" variant="soft" icon="arrowL">
        Kembali ke pesan
      </AppButton>
    </header>

    <div class="filters-row">
      <CategoryFilter v-model="typeFilter" :options="typeOptions" label="Filter jenis item" />
    </div>

    <UiState
      :loading="listApi.loading.value || (!loaded && !listApi.error.value)"
      :error="listApi.error.value"
      :empty="items.length === 0"
      :rows="4"
      error-title="Gagal memuat tempat sampah"
      empty-icon="trash"
      empty-title="Tempat sampah kosong"
      empty-text="Belum ada proyek, anggota, atau pesan yang dihapus."
      @retry="load"
    >
      <div v-if="filteredItems.length === 0" class="filtered-empty">
        <p>Tidak ada item di kategori ini.</p>
        <AppButton variant="ghost" @click="typeFilter = 'all'">Tampilkan semua</AppButton>
      </div>

      <AdminTable
        v-else
        :columns="columns"
        :rows="filteredItems"
        :row-key="(row) => `${row.type}-${row.id}`"
        caption="Daftar item di tempat sampah"
      >
        <template #cell-title="{ row }">
          <div class="item-meta">
            <b>{{ row.title }}</b>
            <small>{{ row.subtitle }}</small>
          </div>
        </template>

        <template #cell-type="{ row }">
          <span class="type-pill">{{ row.type_label }}</span>
        </template>

        <template #cell-deleted_at="{ row }">
          <span class="muted">{{ formatDate(row.deleted_at) }}</span>
        </template>

        <template #cell-actions="{ row }">
          <div class="acts">
            <AppButton
              size="sm"
              variant="soft"
              icon="refresh"
              :loading="busyKey === `${row.type}-${row.id}`"
              @click="handleRestore(row)"
            >
              Pulihkan
            </AppButton>
            <AppButton
              size="sm"
              variant="danger"
              icon="trash"
              :disabled="busyKey === `${row.type}-${row.id}`"
              @click="forceDeleteTarget = row"
            >
              Hapus permanen
            </AppButton>
          </div>
        </template>
      </AdminTable>
    </UiState>

    <AppModal
      :open="Boolean(forceDeleteTarget)"
      title="Hapus permanen?"
      @close="forceDeleteTarget = null"
    >
      <p class="sb2">
        <strong>{{ forceDeleteTarget?.title }}</strong> akan dihapus permanen dan tidak bisa
        dikembalikan lagi.
      </p>
      <template #footer>
        <AppButton variant="ghost" @click="forceDeleteTarget = null">Batal</AppButton>
        <AppButton variant="danger" icon="trash" @click="confirmForceDelete">
          Hapus permanen
        </AppButton>
      </template>
    </AppModal>
  </section>
</template>

<style scoped>
.ahead {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: var(--space-4);
  flex-wrap: wrap;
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

.filters-row {
  margin-bottom: var(--space-4);
}

.filtered-empty {
  padding: var(--space-6) 0;
  display: grid;
  justify-items: start;
  gap: var(--space-3);
  border-top: 1.5px solid var(--color-ink);
  color: var(--color-muted);
  font-weight: var(--weight-semibold);
}

.item-meta b {
  display: block;
  font-weight: 700;
}

.item-meta small {
  display: block;
  color: var(--color-muted);
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
}

.type-pill {
  display: inline-flex;
  align-items: center;
  height: 26px;
  padding: 0 10px;
  border-radius: var(--radius-pill);
  background: var(--color-surface-2);
  font-size: var(--text-xs);
  font-weight: 700;
}

.acts {
  display: inline-flex;
  gap: var(--space-2);
  justify-content: flex-end;
}

.muted {
  color: var(--color-muted);
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
}

.sb2 {
  color: var(--color-muted);
}
</style>
