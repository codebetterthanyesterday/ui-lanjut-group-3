<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import BaseButton from '@/components/BaseButton.vue'
import IconButton from '@/components/IconButton.vue'
import AppModal from '@/components/AppModal.vue'
import CategoryFilter from '@/components/CategoryFilter.vue'
import ProjectArt from '@/components/ProjectArt.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import UiState from '@/components/UiState.vue'
import ActionMenu from '@/components/admin/ActionMenu.vue'
import AdminTable from '@/components/admin/AdminTable.vue'
import FilterBar from '@/components/admin/FilterBar.vue'
import ProjectReviews from '@/components/admin/ProjectReviews.vue'
import { useProjects } from '@/composables/useProjects'
import { useRowActions } from '@/composables/useRowActions'
import { useToast } from '@/composables/useToast'
import { useTouch } from '@/composables/useTouch'

const DEFAULT_SORT = 'featured'
const UNDO_DELAY_MS = 6000
const STATUS_LABELS = {
  draft: 'Draf',
  published: 'Terbit',
  archived: 'Arsip',
}

const touch = useTouch()
const route = useRoute()
const router = useRouter()
const { toast } = useToast()

const {
  projects,
  meta,
  loading,
  loaded,
  error,
  saveError,
  categories,
  fetchAdminProjects,
  updateProjectStatus,
  toggleProjectFeatured,
  deleteProject,
  removeLocalProject,
  restoreLocalProject,
  setLocalProjectOrder,
  reorderProjects,
} = useProjects()

const { isBusy, isRunning, run } = useRowActions()
const WAIT = 'Tunggu perubahan sebelumnya selesai disimpan.'
const deleteTarget = ref(null)
const pendingDeletes = new Map()

function readFilters(query) {
  return {
    search: typeof query.search === 'string' ? query.search : '',
    status: typeof query.status === 'string' ? query.status : '',
    category: typeof query.category === 'string' ? query.category : '',
    sort: typeof query.sort === 'string' && query.sort ? query.sort : DEFAULT_SORT,
  }
}

function readPage(query) {
  const num = Number(query.page)
  return Number.isInteger(num) && num > 1 ? num : 1
}

function toQuery(nextFilters, nextPage) {
  const query = {}
  if (nextFilters.search.trim()) query.search = nextFilters.search.trim()
  if (nextFilters.status) query.status = nextFilters.status
  if (nextFilters.category) query.category = nextFilters.category
  if (nextFilters.sort && nextFilters.sort !== DEFAULT_SORT) query.sort = nextFilters.sort
  if (nextPage > 1) query.page = String(nextPage)
  return query
}

const filters = ref(readFilters(route.query))
const page = ref(readPage(route.query))

// Simpan kategori yang pernah dilihat agar opsi dropdown tidak hilang saat tabel difilter.
const knownCategories = ref(new Map())

const categoryOptions = computed(() => [...knownCategories.value.values()])

const STATUS_TABS = [
  { value: 'all', label: 'Semua' },
  { value: 'published', label: 'Terbit' },
  { value: 'draft', label: 'Draf' },
  { value: 'archived', label: 'Arsip' },
]

const filterFields = computed(() => [
  {
    key: 'category',
    label: 'Filter kategori',
    short: 'Kategori',
    options: [
      { value: '', label: 'Semua kategori' },
      ...categoryOptions.value.map((c) => ({ value: c.slug, label: c.name })),
    ],
  },
  {
    key: 'sort',
    label: 'Urutkan proyek',
    short: 'Urutkan',
    defaultValue: DEFAULT_SORT,
    options: [
      { value: 'featured', label: 'Unggulan dulu' },
      { value: 'newest', label: 'Tahun terbaru' },
      { value: 'oldest', label: 'Tahun terlama' },
      { value: 'title_asc', label: 'Judul A–Z' },
      { value: 'title_desc', label: 'Judul Z–A' },
      { value: 'updated', label: 'Terakhir diubah' },
    ],
  },
])

const columns = [
  { key: 'title', label: 'Proyek' },
  { key: 'category', label: 'Kategori' },
  { key: 'year', label: 'Tahun', align: 'center' },
  { key: 'status', label: 'Status', mobile: true },
  { key: 'actions', label: 'Aksi', align: 'right' },
]

const hasActiveFilter = computed(
  () =>
    Boolean(filters.value.search.trim()) ||
    Boolean(filters.value.status) ||
    Boolean(filters.value.category) ||
    filters.value.sort !== DEFAULT_SORT,
)

const featuredProjects = computed(() => projects.value.filter((p) => Boolean(p.featured)))
const canReorderFeatured = computed(
  () => !hasActiveFilter.value && featuredProjects.value.length > 1,
)

const reordering = computed(() => isBusy('urutan'))
const moveFeaturedProject = (from, to) => run('urutan', () => saveOrder(from, to))

async function saveOrder(fromIndex, toIndex) {
  if (!canReorderFeatured.value) return
  const list = [...featuredProjects.value]
  if (fromIndex < 0 || fromIndex >= list.length) return
  const clampedTo = Math.max(0, Math.min(toIndex, list.length - 1))
  if (fromIndex === clampedTo) return

  const snapshot = [...list]
  const [moved] = list.splice(fromIndex, 1)
  list.splice(clampedTo, 0, moved)

  setLocalProjectOrder(list)
  const saved = await reorderProjects(list.map((p) => p.id))
  if (!saved) {
    setLocalProjectOrder(snapshot)
    toast(saveError.value?.message || 'Gagal menyimpan urutan karya pilihan.', { bad: true })
    return
  }
  toast('Urutan karya pilihan disimpan')
}

function rememberCategories() {
  if (!categories.value.length) return
  const next = new Map(knownCategories.value)
  for (const item of categories.value) {
    next.set(item.slug, { slug: item.slug, name: item.name })
  }
  knownCategories.value = next
}

async function load() {
  const payload = await fetchAdminProjects({
    search: filters.value.search.trim(),
    status: filters.value.status,
    category: filters.value.category,
    sort: filters.value.sort,
    page: page.value,
  })
  if (payload) {
    rememberCategories()
    for (const id of pendingDeletes.keys()) {
      removeLocalProject(id)
    }
  }
}

function syncUrlAndLoad() {
  router.replace({ query: toQuery(filters.value, page.value) })
  load()
}

function onFilterUpdate(nextFilters) {
  filters.value = nextFilters
  page.value = 1
  syncUrlAndLoad()
}

function resetAll() {
  filters.value = { search: '', status: '', category: '', sort: DEFAULT_SORT }
  page.value = 1
  syncUrlAndLoad()
}

function goToPage(nextPage) {
  if (nextPage < 1 || (meta.value?.last_page && nextPage > meta.value.last_page)) return
  page.value = nextPage
  syncUrlAndLoad()
}

async function handleStatusChange(row, nextStatus) {
  if (!nextStatus || nextStatus === row.status || isBusy(row.id)) return

  const updated = await run(row.id, () => updateProjectStatus(row.id, nextStatus), 'status')

  if (!updated) {
    toast(saveError.value?.message || 'Gagal mengubah status proyek.', { bad: true })
    return
  }

  toast(`Status "${updated.title}" diubah ke ${STATUS_LABELS[updated.status] ?? updated.status}`)
}

async function handleToggleFeatured(row) {
  if (isBusy(row.id)) return

  const updated = await run(row.id, () => toggleProjectFeatured(row.id, !row.featured), 'pilihan')

  if (!updated) {
    toast(saveError.value?.message || 'Gagal mengubah status unggulan.', { bad: true })
    return
  }

  toast(
    updated.featured
      ? `"${updated.title}" ditandai sebagai karya pilihan`
      : `"${updated.title}" dihapus dari karya pilihan`,
  )
}

async function commitDelete(projectId) {
  const pending = pendingDeletes.get(projectId)
  if (!pending) return
  pendingDeletes.delete(projectId)
  clearTimeout(pending.timerId)

  const deleted = await deleteProject(projectId)
  if (!deleted) {
    restoreLocalProject(pending.snapshot.project, pending.snapshot.index)
    toast(saveError.value?.message || `Gagal menghapus "${pending.snapshot.project.title}".`, {
      bad: true,
    })
  }
}

function undoDelete(projectId) {
  const pending = pendingDeletes.get(projectId)
  if (!pending) return
  pendingDeletes.delete(projectId)
  clearTimeout(pending.timerId)
  restoreLocalProject(pending.snapshot.project, pending.snapshot.index)
  toast(`Penghapusan "${pending.snapshot.project.title}" dibatalkan`)
}

function confirmDelete() {
  const target = deleteTarget.value
  if (!target) return
  deleteTarget.value = null

  const snapshot = removeLocalProject(target.id)
  if (!snapshot) return

  const timerId = setTimeout(() => commitDelete(target.id), UNDO_DELAY_MS)
  pendingDeletes.set(target.id, { timerId, snapshot })

  toast(`"${target.title}" dihapus`, {
    duration: UNDO_DELAY_MS,
    action: {
      label: 'Urungkan',
      onClick: () => undoDelete(target.id),
    },
  })
}

// Ikuti perubahan route.query dari tombol Back/Forward browser atau menu rail.
watch(
  () => route.query,
  (query) => {
    const nextFilters = readFilters(query)
    const nextPage = readPage(query)
    const currentKey = JSON.stringify(toQuery(filters.value, page.value))
    const targetKey = JSON.stringify(toQuery(nextFilters, nextPage))
    if (currentKey === targetKey) return
    filters.value = nextFilters
    page.value = nextPage
    load()
  },
)

onMounted(load)
</script>

<template>
  <section class="page">
    <header class="ahead">
      <h1>Proyek</h1>
      <AppButton :to="{ name: 'admin-project-new' }" icon="plus">Tambah proyek</AppButton>
    </header>

    <ProjectReviews :project-id="Number(route.query.review) || null" @decided="load" />

    <div class="leaf">
      <FilterBar
        :model-value="filters"
        :fields="filterFields"
        search-placeholder="Cari judul, ringkasan, atau klien"
        @update:model-value="onFilterUpdate"
        @reset="resetAll"
      >
        <template #tabs>
          <CategoryFilter
            :model-value="filters.status || 'all'"
            :options="STATUS_TABS"
            label="Filter status"
            @update:model-value="
              onFilterUpdate({ ...filters, status: $event === 'all' ? '' : $event })
            "
          />
        </template>
      </FilterBar>

      <UiState
        :loading="loading || (!loaded && !error)"
        :error="error"
        :empty="projects.length === 0"
        :rows="5"
        error-title="Gagal memuat daftar proyek"
        :empty-title="hasActiveFilter ? 'Tidak ada proyek yang cocok' : 'Belum ada proyek'"
        :empty-text="
          hasActiveFilter
            ? 'Coba ubah kata kunci atau hapus filter yang aktif.'
            : 'Tambahkan proyek pertama untuk ditampilkan di portofolio.'
        "
        :empty-icon="hasActiveFilter ? 'search' : 'grid'"
        @retry="load"
      >
        <template #empty-actions>
          <AppButton v-if="hasActiveFilter" variant="soft" @click="resetAll">
            Hapus filter
          </AppButton>
          <AppButton v-else :to="{ name: 'admin-project-new' }" icon="plus">
            Tambah proyek
          </AppButton>
        </template>

        <AdminTable
          :columns="columns"
          :rows="projects"
          :draggable-rows="(row) => canReorderFeatured && !reordering && Boolean(row.featured)"
          caption="Daftar proyek portofolio"
          @reorder="({ fromIndex, toIndex }) => moveFeaturedProject(fromIndex, toIndex)"
        >
          <template #cell-title="{ row }">
            <RouterLink
              :to="{ name: 'admin-project-edit', params: { id: row.id } }"
              class="proj-cell"
              draggable="false"
            >
              <span class="thumb" aria-hidden="true"><ProjectArt :project="row" /></span>
              <span class="line-text">
                <b>{{ row.title }}</b>
                <small v-if="row.client || row.lead || row.members?.length">
                  {{
                    [
                      row.client,
                      row.lead && `Ketua ${row.lead.name}`,
                      row.members?.length ? `${row.members.length} anggota` : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')
                  }}
                </small>
              </span>
            </RouterLink>
          </template>

          <template #cell-category="{ row }">
            <span class="line-meta">{{ row.category || '—' }}</span>
          </template>

          <template #cell-year="{ row }">
            <span class="line-meta">{{ row.year || '—' }}</span>
          </template>

          <template #cell-status="{ row }">
            <ActionMenu
              :label="`Ubah status ${row.title}`"
              align="start"
              trigger-class="status-button"
              :busy="isRunning(row.id, 'status')"
              :disabled="isBusy(row.id)"
            >
              <template #trigger>
                <StatusBadge kind="project" :status="row.status || 'draft'" />
                <AppIcon name="chevD" :size="14" />
              </template>
              <BaseButton
                v-for="(label, value) in STATUS_LABELS"
                :key="value"
                class="status-option"
                :data-status="value"
                :aria-pressed="(row.status || 'draft') === value"
                :disabled="(row.status || 'draft') === value"
                :disabled-reason="`Status proyek ini sudah ${label}.`"
                @click="handleStatusChange(row, value)"
              >
                {{ label }}
                <AppIcon
                  v-if="(row.status || 'draft') === value"
                  name="check"
                  :size="16"
                  class="checked"
                />
              </BaseButton>
            </ActionMenu>
            <!-- HP: kolom Kategori dan Tahun tidak muat, jadi ikut di baris status. -->
            <span class="line-meta row-meta">
              {{ [row.category, row.year].filter(Boolean).join(' · ') }}
            </span>
          </template>

          <template #cell-actions="{ row, index }">
            <div class="acts">
              <IconButton
                icon="star"
                class="star"
                :class="{ on: row.featured }"
                :loading="isRunning(row.id, 'pilihan')"
                :disabled="isBusy(row.id)"
                :aria-pressed="Boolean(row.featured)"
                :label="
                  row.featured
                    ? `Hapus ${row.title} dari pilihan`
                    : `Tandai ${row.title} sebagai pilihan`
                "
                :title="row.featured ? 'Karya pilihan' : 'Jadikan pilihan'"
                @click="handleToggleFeatured(row)"
              />
              <ActionMenu :label="`Aksi ${row.title}`">
                <RouterLink :to="{ name: 'admin-project-edit', params: { id: row.id } }">
                  <AppIcon name="edit" :size="18" />Ubah
                </RouterLink>
                <RouterLink
                  v-if="row.status === 'published' && row.slug"
                  :to="{ name: 'project-detail', params: { slug: row.slug } }"
                >
                  <AppIcon name="arrowUR" :size="18" />Lihat di situs
                </RouterLink>
                <template v-if="canReorderFeatured && row.featured">
                  <BaseButton
                    :disabled="index === 0 || reordering"
                    :disabled-reason="reordering ? WAIT : 'Sudah di urutan pertama.'"
                    :aria-label="`Naikkan urutan pilihan ${row.title}`"
                    @click="moveFeaturedProject(index, index - 1)"
                  >
                    <AppIcon name="chevU" :size="18" />Naikkan urutan
                  </BaseButton>
                  <BaseButton
                    :disabled="index === featuredProjects.length - 1 || reordering"
                    :disabled-reason="reordering ? WAIT : 'Sudah di urutan terakhir.'"
                    :aria-label="`Turunkan urutan pilihan ${row.title}`"
                    @click="moveFeaturedProject(index, index + 1)"
                  >
                    <AppIcon name="chevD" :size="18" />Turunkan urutan
                  </BaseButton>
                </template>
                <hr />
                <BaseButton
                  class="danger delete-btn"
                  :disabled="isBusy(row.id)"
                  :disabled-reason="WAIT"
                  :aria-label="`Hapus ${row.title}`"
                  @click="deleteTarget = row"
                >
                  <AppIcon name="trash" :size="18" />Hapus
                </BaseButton>
              </ActionMenu>
            </div>
          </template>
        </AdminTable>

        <p v-if="canReorderFeatured" class="leaf-note reorder-hint">
          {{
            touch
              ? 'Ketuk ⋯ pada proyek berbintang untuk mengatur urutannya di beranda.'
              : 'Seret proyek berbintang untuk mengatur urutannya di beranda.'
          }}
        </p>

        <nav v-if="meta && meta.last_page > 1" class="pager" aria-label="Paginasi proyek">
          <span class="pager-info">
            Halaman {{ meta.current_page }} dari {{ meta.last_page }}
            <template v-if="meta.total != null"> ({{ meta.total }} proyek)</template>
          </span>
          <div class="pager-btns">
            <AppButton
              variant="soft"
              size="sm"
              icon="chevL"
              :disabled="meta.current_page <= 1"
              disabled-reason="Ini halaman pertama."
              @click="goToPage(meta.current_page - 1)"
            >
              Sebelumnya
            </AppButton>
            <AppButton
              variant="soft"
              size="sm"
              icon-right="chevR"
              :disabled="meta.current_page >= meta.last_page"
              disabled-reason="Ini halaman terakhir."
              @click="goToPage(meta.current_page + 1)"
            >
              Berikutnya
            </AppButton>
          </div>
        </nav>
      </UiState>
    </div>

    <AppModal :open="Boolean(deleteTarget)" title="Hapus proyek ini?" @close="deleteTarget = null">
      <p class="sb2">
        “{{ deleteTarget?.title }}” akan dihapus dari daftar. Kamu punya 6 detik untuk
        mengurungkannya.
      </p>
      <template #footer>
        <AppButton variant="ghost" @click="deleteTarget = null">Batal</AppButton>
        <AppButton variant="danger" icon="trash" class="confirm-delete" @click="confirmDelete">
          Hapus
        </AppButton>
      </template>
    </AppModal>
  </section>
</template>

<style scoped>
.proj-cell {
  display: flex;
  align-items: center;
  gap: 14px;
  text-decoration: none;
}

.thumb {
  flex: none;
  width: 72px;
  aspect-ratio: 8 / 5;
  overflow: hidden;
  border-radius: 9px;
}

.thumb :deep(:is(svg, img)) {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

:deep(.status-button) {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  margin-left: -10px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--radius-pill);
  background: none;
  cursor: pointer;
}

:deep(.status-button:is(:hover, [aria-expanded='true'])) {
  background: var(--panel-hover);
}

:deep(.status-button > svg) {
  color: var(--color-muted);
}

.acts {
  display: inline-flex;
  align-items: center;
}

.row-meta {
  display: none;
}

.star.on :deep(path) {
  fill: var(--color-accent-lime);
}

.star.on {
  color: var(--color-ink);
}

.pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: 12px 14px 12px 22px;
  border-top: 1px solid var(--color-line);
  color: var(--color-muted);
  font-size: var(--text-sm);
}

.pager-btns {
  display: flex;
  gap: var(--space-2);
}

@media (max-width: 860px) {
  .thumb {
    width: 60px;
  }

  :deep(.status-button) {
    margin-left: 64px;
  }

  .row-meta {
    display: inline;
    margin-left: 2px;
  }

  /* Aksi di atas, bintang di bawahnya: judul tetap punya ruang. */
  .acts {
    flex-direction: column-reverse;
  }

  .pager {
    flex-wrap: wrap;
  }
}
</style>
