<script setup>
import { computed, onMounted, ref } from 'vue'
import AppButton from '@/components/AppButton.vue'
import AppModal from '@/components/AppModal.vue'
import CategoryFilter from '@/components/CategoryFilter.vue'
import UiState from '@/components/UiState.vue'
import AdminTable from '@/components/admin/AdminTable.vue'
import { useApi } from '@/composables/useApi'
import { useMessages } from '@/composables/useMessages'
import { useRowActions } from '@/composables/useRowActions'
import { useToast } from '@/composables/useToast'

const { toast } = useToast()
const { loadUnreadCount } = useMessages()
const listApi = useApi()
const actionApi = useApi()

const typeFilter = ref('all')
const { isBusy, isRunning, run } = useRowActions()
const keyOf = (item) => `${item.type}-${item.id}`
const forceDeleteTarget = ref(null)

const items = computed(() => listApi.data.value?.data ?? [])
const counts = computed(
  () =>
    listApi.data.value?.counts ?? {
      all: items.value.length,
      message: 0,
      project: 0,
      member: 0,
      media: 0,
    },
)
const loaded = computed(() => listApi.data.value !== null)

const typeOptions = computed(() => [
  { value: 'all', label: 'Semua', count: counts.value.all },
  { value: 'message', label: 'Pesan', count: counts.value.message },
  { value: 'project', label: 'Proyek', count: counts.value.project },
  { value: 'member', label: 'Anggota', count: counts.value.member },
  { value: 'media', label: 'Media', count: counts.value.media ?? 0 },
])

const filteredItems = computed(() =>
  typeFilter.value === 'all'
    ? items.value
    : items.value.filter((item) => item.type === typeFilter.value),
)

const columns = [
  { key: 'title', label: 'Item' },
  { key: 'type', label: 'Jenis' },
  { key: 'deleted_at', label: 'Dihapus pada', mobile: true },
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
  if (isBusy(keyOf(item))) return
  const res = await run(
    keyOf(item),
    () => actionApi.post(`/admin/trash/${item.type}/${item.id}/restore`),
    'restore',
  )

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

const deletingNow = computed(
  () => Boolean(forceDeleteTarget.value) && isRunning(keyOf(forceDeleteTarget.value), 'delete'),
)

async function confirmForceDelete() {
  const target = forceDeleteTarget.value
  if (!target || isBusy(keyOf(target))) return

  const failure = await run(
    keyOf(target),
    async () => {
      await actionApi.del(`/admin/trash/${target.type}/${target.id}`)
      return actionApi.error.value
    },
    'delete',
  )
  forceDeleteTarget.value = null

  if (failure) {
    toast(failure.message || 'Gagal menghapus permanen', { bad: true })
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
      <h1>Tempat sampah</h1>
    </header>

    <div class="leaf">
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
        empty-text="Belum ada proyek, anggota, pesan, atau media yang dihapus."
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
            <div class="line-text">
              <b>{{ row.title }}</b>
              <small>{{ row.subtitle }}</small>
            </div>
          </template>

          <template #cell-type="{ row }">
            <span class="line-meta">{{ row.type_label }}</span>
          </template>

          <template #cell-deleted_at="{ row }">
            <span class="line-meta">{{ formatDate(row.deleted_at) }}</span>
          </template>

          <template #cell-actions="{ row }">
            <div class="acts">
              <AppButton
                size="sm"
                variant="soft"
                icon="refresh"
                :loading="isRunning(keyOf(row), 'restore')"
                :disabled="isBusy(keyOf(row))"
                @click="handleRestore(row)"
              >
                Pulihkan
              </AppButton>
              <AppButton
                size="sm"
                variant="ghost"
                icon="trash"
                :disabled="isBusy(keyOf(row))"
                @click="forceDeleteTarget = row"
              >
                Hapus permanen
              </AppButton>
            </div>
          </template>
        </AdminTable>
      </UiState>
    </div>

    <AppModal
      :open="Boolean(forceDeleteTarget)"
      title="Hapus permanen?"
      :busy="deletingNow"
      @close="forceDeleteTarget = null"
    >
      <p class="sb2">
        <strong>{{ forceDeleteTarget?.title }}</strong> akan dihapus permanen dan tidak bisa
        dikembalikan lagi.
      </p>
      <template #footer>
        <AppButton variant="ghost" :disabled="deletingNow" @click="forceDeleteTarget = null"
          >Batal</AppButton
        >
        <AppButton variant="danger" icon="trash" :loading="deletingNow" @click="confirmForceDelete">
          Hapus permanen
        </AppButton>
      </template>
    </AppModal>
  </section>
</template>

<style scoped>
.filters-row {
  padding: 12px 14px;
  border-bottom: 1px solid var(--color-line);
}

.acts {
  display: inline-flex;
  gap: 4px;
}

@media (max-width: 860px) {
  .acts {
    flex-direction: column;
  }
}
</style>
