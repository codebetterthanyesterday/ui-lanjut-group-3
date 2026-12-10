<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppModal from '@/components/AppModal.vue'
import ProjectArt from '@/components/ProjectArt.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import UiState from '@/components/UiState.vue'
import AdminTable from '@/components/admin/AdminTable.vue'
import FilterBar from '@/components/admin/FilterBar.vue'
import { useProjects } from '@/composables/useProjects'
import { useToast } from '@/composables/useToast'

const DEFAULT_SORT = 'featured'
const UNDO_DELAY_MS = 6000
const STATUS_LABELS = {
  draft: 'Draf',
  published: 'Terbit',
  archived: 'Arsip',
}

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

const busyId = ref(null)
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

const filterFields = computed(() => [
  {
    key: 'status',
    label: 'Filter status',
    options: [
      { value: '', label: 'Semua status' },
      { value: 'published', label: 'Terbit' },
      { value: 'draft', label: 'Draf' },
      { value: 'archived', label: 'Arsip' },
    ],
  },
  {
    key: 'category',
    label: 'Filter kategori',
    options: [
      { value: '', label: 'Semua kategori' },
      ...categoryOptions.value.map((c) => ({ value: c.slug, label: c.name })),
    ],
  },
  {
    key: 'sort',
    label: 'Urutkan proyek',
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
  { key: 'status', label: 'Status' },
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

async function moveFeaturedProject(fromIndex, toIndex) {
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

async function handleStatusChange(row, event) {
  const nextStatus = event.target.value
  if (!nextStatus || nextStatus === row.status || busyId.value === row.id) return

  busyId.value = row.id
  const updated = await updateProjectStatus(row.id, nextStatus)
  busyId.value = null

  if (!updated) {
    event.target.value = row.status || 'draft'
    toast(saveError.value?.message || 'Gagal mengubah status proyek.', { bad: true })
    return
  }

  toast(`Status "${updated.title}" diubah ke ${STATUS_LABELS[updated.status] ?? updated.status}`)
}

async function handleToggleFeatured(row) {
  if (busyId.value === row.id) return

  busyId.value = row.id
  const updated = await toggleProjectFeatured(row.id, !row.featured)
  busyId.value = null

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
      <div>
        <small>Konten</small>
        <h1>Proyek</h1>
        <p>Kelola daftar proyek: cari, saring, dan atur urutan tampil.</p>
      </div>
      <div class="ahead-acts">
        <!-- Kategori proyek (E10-07): juga bisa dibuka dari menu samping. -->
        <AppButton :to="{ name: 'admin-categories' }" variant="ghost" icon="tag">
          Kategori
        </AppButton>
        <AppButton :to="{ name: 'admin-project-new' }" variant="accent" icon="plus">
          Tambah proyek
        </AppButton>
      </div>
    </header>

    <FilterBar
      :model-value="filters"
      :fields="filterFields"
      search-placeholder="Cari judul, ringkasan, atau klien..."
      @update:model-value="onFilterUpdate"
      @reset="resetAll"
    />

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
        <AppButton v-if="hasActiveFilter" variant="ghost" @click="resetAll">
          Hapus filter
        </AppButton>
        <AppButton v-else :to="{ name: 'admin-project-new' }" icon="plus">
          Tambah proyek
        </AppButton>
      </template>

      <p v-if="canReorderFeatured" class="reorder-hint">
        <AppIcon name="grip" :size="15" />
        Seret proyek pilihan untuk mengatur urutan tampil di beranda.
      </p>

      <AdminTable
        :columns="columns"
        :rows="projects"
        :draggable-rows="(row) => canReorderFeatured && Boolean(row.featured)"
        caption="Daftar proyek portofolio"
        @reorder="({ fromIndex, toIndex }) => moveFeaturedProject(fromIndex, toIndex)"
      >
        <template #cell-title="{ row }">
          <div class="proj-cell">
            <span
              v-if="canReorderFeatured && row.featured"
              class="drag-handle"
              aria-hidden="true"
              title="Seret untuk urutkan pilihan"
            >
              <AppIcon name="grip" :size="16" />
            </span>
            <div class="thumb" aria-hidden="true">
              <ProjectArt :project="row" />
            </div>
            <div class="proj-meta">
              <div class="proj-name">
                <b>{{ row.title }}</b>
                <span v-if="row.featured" class="feat-badge" title="Karya pilihan">
                  <AppIcon name="star" :size="13" :stroke-width="2.6" />
                  Pilihan
                </span>
              </div>
              <small v-if="row.client || row.members?.length">
                {{
                  [row.client, row.members?.length ? `${row.members.length} anggota` : '']
                    .filter(Boolean)
                    .join(' · ')
                }}
              </small>
            </div>
          </div>
        </template>

        <template #cell-category="{ row }">
          {{ row.category || '—' }}
        </template>

        <template #cell-year="{ row }">
          {{ row.year || '—' }}
        </template>

        <template #cell-status="{ row }">
          <div class="status-cell">
            <StatusBadge kind="project" :status="row.status || 'draft'" />
            <select
              class="status-select"
              :value="row.status || 'draft'"
              :disabled="busyId === row.id"
              :aria-label="`Ubah status ${row.title}`"
              @change="handleStatusChange(row, $event)"
            >
              <option value="draft">Draf</option>
              <option value="published">Terbit</option>
              <option value="archived">Arsip</option>
            </select>
          </div>
        </template>

        <template #cell-actions="{ row, index }">
          <div class="acts">
            <template v-if="canReorderFeatured && row.featured">
              <button
                type="button"
                class="iconbtn"
                :disabled="index === 0 || busyId === row.id"
                :aria-label="`Naikkan urutan pilihan ${row.title}`"
                title="Naikkan urutan pilihan"
                @click="moveFeaturedProject(index, index - 1)"
              >
                <AppIcon name="chevU" :size="17" />
              </button>
              <button
                type="button"
                class="iconbtn"
                :disabled="index === featuredProjects.length - 1 || busyId === row.id"
                :aria-label="`Turunkan urutan pilihan ${row.title}`"
                title="Turunkan urutan pilihan"
                @click="moveFeaturedProject(index, index + 1)"
              >
                <AppIcon name="chevD" :size="17" />
              </button>
            </template>
            <button
              type="button"
              class="iconbtn star"
              :class="{ on: row.featured }"
              :disabled="busyId === row.id"
              :aria-pressed="Boolean(row.featured)"
              :aria-label="
                row.featured
                  ? `Hapus ${row.title} dari pilihan`
                  : `Tandai ${row.title} sebagai pilihan`
              "
              :title="row.featured ? 'Karya pilihan' : 'Jadikan pilihan'"
              @click="handleToggleFeatured(row)"
            >
              <AppIcon name="star" :size="18" :stroke-width="row.featured ? 2.6 : 2" />
            </button>
            <RouterLink
              :to="{ name: 'admin-project-edit', params: { id: row.id } }"
              class="iconbtn"
              aria-label="Ubah proyek"
              title="Ubah"
            >
              <AppIcon name="edit" :size="18" />
            </RouterLink>
            <RouterLink
              v-if="row.status === 'published' && row.slug"
              :to="{ name: 'project-detail', params: { slug: row.slug } }"
              class="iconbtn"
              aria-label="Lihat di situs"
              title="Lihat di situs"
            >
              <AppIcon name="arrowUR" :size="18" />
            </RouterLink>
            <button
              type="button"
              class="iconbtn delete-btn"
              :disabled="busyId === row.id"
              :aria-label="`Hapus ${row.title}`"
              title="Hapus"
              @click="deleteTarget = row"
            >
              <AppIcon name="trash" :size="18" />
            </button>
          </div>
        </template>
      </AdminTable>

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
            @click="goToPage(meta.current_page - 1)"
          >
            Sebelumnya
          </AppButton>
          <AppButton
            variant="soft"
            size="sm"
            icon-right="chevR"
            :disabled="meta.current_page >= meta.last_page"
            @click="goToPage(meta.current_page + 1)"
          >
            Berikutnya
          </AppButton>
        </div>
      </nav>
    </UiState>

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

.proj-cell {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 220px;
}

.reorder-hint {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
  color: var(--color-muted);
  margin-bottom: var(--space-2);
}

.drag-handle {
  color: var(--color-muted);
  display: grid;
  place-items: center;
  flex: none;
}

.thumb {
  position: relative;
  flex: none;
  width: 68px;
  height: 48px;
  border-radius: var(--radius-md);
  overflow: hidden;
}

.thumb :deep(svg) {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.proj-meta {
  min-width: 0;
}

.proj-name {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.proj-meta b {
  font-weight: 700;
}

.proj-meta small {
  display: block;
  color: var(--color-muted);
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
}

.feat-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 22px;
  padding: 0 8px;
  border-radius: var(--radius-pill);
  font-size: 11px;
  font-weight: 700;
  background: var(--color-accent-lime);
  color: var(--color-on-accent);
}

.status-cell {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
}

.status-select {
  height: 32px;
  padding: 0 var(--space-2);
  border: 1px solid var(--color-line-strong);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  color: var(--color-ink);
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
  cursor: pointer;
}

.status-select:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.acts {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 2px;
}

.iconbtn.star {
  color: var(--color-muted);
}

.iconbtn.star.on {
  color: var(--color-status-off);
}

.iconbtn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.iconbtn.delete-btn:hover {
  color: var(--color-danger);
}

.pager {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-3);
  margin-top: var(--space-5);
}

.pager-info {
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
  color: var(--color-muted);
}

.pager-btns {
  display: flex;
  gap: var(--space-2);
}
.ahead-acts {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}
</style>
