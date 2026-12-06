<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppModal from '@/components/AppModal.vue'
import MemberAvatar from '@/components/MemberAvatar.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import UiState from '@/components/UiState.vue'
import AdminTable from '@/components/admin/AdminTable.vue'
import FilterBar from '@/components/admin/FilterBar.vue'
import { MEMBER_ROLES, useMembers } from '@/composables/useMembers'
import { useToast } from '@/composables/useToast'

const UNDO_DELAY_MS = 6000
const ROLE_LABELS = Object.fromEntries(MEMBER_ROLES.map((r) => [r.value, r.label]))

const { toast } = useToast()

const {
  members,
  loading,
  loaded,
  error,
  saveError,
  search,
  roleKey,
  availability,
  sortBy,
  sortedMembers,
  resetFilters,
  fetchAdminMembers,
  toggleAvailability,
  deleteMember,
  removeLocalMember,
  restoreLocalMember,
  setLocalOrder,
  reorderMembers,
} = useMembers()

const busyId = ref(null)
const deleteTarget = ref(null)
const pendingDeletes = new Map()

const filters = computed({
  get: () => ({
    search: search.value,
    role_key: roleKey.value,
    availability: availability.value,
    sort: sortBy.value,
  }),
  set: (next) => {
    search.value = next.search ?? ''
    roleKey.value = next.role_key ?? 'all'
    availability.value = next.availability ?? 'all'
    sortBy.value = next.sort ?? 'order'
  },
})

const filterFields = [
  {
    key: 'role_key',
    label: 'Filter peran',
    defaultValue: 'all',
    options: [
      { value: 'all', label: 'Semua peran' },
      ...MEMBER_ROLES.map((r) => ({ value: r.value, label: r.label })),
    ],
  },
  {
    key: 'availability',
    label: 'Filter ketersediaan',
    defaultValue: 'all',
    options: [
      { value: 'all', label: 'Semua status' },
      { value: 'available', label: 'Tersedia' },
      { value: 'busy', label: 'Sibuk' },
    ],
  },
  {
    key: 'sort',
    label: 'Urutkan anggota',
    defaultValue: 'order',
    options: [
      { value: 'order', label: 'Urutan tim' },
      { value: 'name-asc', label: 'Nama A–Z' },
      { value: 'name-desc', label: 'Nama Z–A' },
      { value: 'available-first', label: 'Tersedia dulu' },
      { value: 'projects-desc', label: 'Karya terbanyak' },
    ],
  },
]

const columns = [
  { key: 'member', label: 'Anggota' },
  { key: 'role', label: 'Peran' },
  { key: 'available', label: 'Ketersediaan' },
  { key: 'actions', label: 'Aksi', align: 'right' },
]

const hasActiveFilter = computed(
  () =>
    Boolean(search.value.trim()) ||
    roleKey.value !== 'all' ||
    availability.value !== 'all' ||
    sortBy.value !== 'order',
)

const canReorder = computed(() => !hasActiveFilter.value && sortedMembers.value.length > 1)

async function moveMember(fromIndex, toIndex) {
  if (!canReorder.value || fromIndex === toIndex) return
  if (toIndex < 0 || toIndex >= sortedMembers.value.length) return

  const snapshot = [...sortedMembers.value]
  const next = [...snapshot]
  const [moved] = next.splice(fromIndex, 1)
  next.splice(toIndex, 0, moved)

  setLocalOrder(next)
  const saved = await reorderMembers(next.map((m) => m.id))
  if (!saved) {
    setLocalOrder(snapshot)
    toast(saveError.value?.message || 'Gagal menyimpan urutan anggota.', { bad: true })
    return
  }
  toast('Urutan anggota disimpan')
}

async function load() {
  const payload = await fetchAdminMembers()
  if (payload) {
    for (const id of pendingDeletes.keys()) {
      removeLocalMember(id)
    }
  }
}

async function handleToggleAvailable(row) {
  if (busyId.value === row.id) return
  busyId.value = row.id
  const updated = await toggleAvailability(row.id, !row.available)
  busyId.value = null

  if (!updated) {
    toast(saveError.value?.message || 'Gagal mengubah ketersediaan anggota.', { bad: true })
    return
  }

  const firstName = updated.name.split(' ')[0]
  toast(updated.available ? `${firstName} kini menerima proyek` : `${firstName} ditandai sibuk`)
}

async function commitDelete(memberId) {
  const pending = pendingDeletes.get(memberId)
  if (!pending) return
  pendingDeletes.delete(memberId)
  clearTimeout(pending.timerId)

  const deleted = await deleteMember(memberId)
  if (!deleted) {
    restoreLocalMember(pending.snapshot.member, pending.snapshot.index)
    toast(saveError.value?.message || `Gagal menghapus "${pending.snapshot.member.name}".`, {
      bad: true,
    })
  }
}

function undoDelete(memberId) {
  const pending = pendingDeletes.get(memberId)
  if (!pending) return
  pendingDeletes.delete(memberId)
  clearTimeout(pending.timerId)
  restoreLocalMember(pending.snapshot.member, pending.snapshot.index)
  toast(`Penghapusan "${pending.snapshot.member.name}" dibatalkan`)
}

function confirmDelete() {
  const target = deleteTarget.value
  if (!target) return
  deleteTarget.value = null

  const snapshot = removeLocalMember(target.id)
  if (!snapshot) return

  const timerId = setTimeout(() => commitDelete(target.id), UNDO_DELAY_MS)
  pendingDeletes.set(target.id, { timerId, snapshot })

  toast(`"${target.name}" dihapus`, {
    duration: UNDO_DELAY_MS,
    action: {
      label: 'Urungkan',
      onClick: () => undoDelete(target.id),
    },
  })
}

onMounted(load)
</script>

<template>
  <section class="page">
    <header class="ahead">
      <div>
        <small>Tim</small>
        <h1>Anggota</h1>
        <p>Kelola profil, keahlian, dan status ketersediaan anggota tim.</p>
      </div>
      <AppButton :to="{ name: 'admin-member-new' }" variant="accent" icon="plus">
        Tambah anggota
      </AppButton>
    </header>

    <FilterBar
      v-model="filters"
      :fields="filterFields"
      search-placeholder="Cari nama, peran, kota, atau skill..."
      @reset="resetFilters"
    />

    <UiState
      :loading="loading || (!loaded && !error)"
      :error="error"
      :empty="members.length === 0"
      :rows="5"
      error-title="Gagal memuat daftar anggota"
      empty-title="Belum ada anggota"
      empty-text="Tambahkan anggota pertama untuk ditampilkan di halaman Tim."
      empty-icon="users"
      @retry="load"
    >
      <template #empty-actions>
        <AppButton :to="{ name: 'admin-member-new' }" icon="plus">Tambah anggota</AppButton>
      </template>

      <div v-if="sortedMembers.length === 0" class="filtered-empty">
        <p>Tidak ada anggota yang cocok dengan pencarian atau filter.</p>
        <AppButton variant="ghost" @click="resetFilters">Hapus filter</AppButton>
      </div>

      <template v-else>
        <p v-if="canReorder" class="reorder-hint">
          <AppIcon name="grip" :size="15" />
          Seret baris atau gunakan panah untuk mengatur urutan tampil anggota.
        </p>

        <AdminTable
          :columns="columns"
          :rows="sortedMembers"
          :draggable-rows="canReorder"
          caption="Daftar anggota tim"
          @reorder="({ fromIndex, toIndex }) => moveMember(fromIndex, toIndex)"
        >
        <template #cell-member="{ row }">
          <div class="member-cell">
            <span v-if="canReorder" class="drag-handle" aria-hidden="true" title="Seret untuk urutkan">
              <AppIcon name="grip" :size="16" />
            </span>
            <MemberAvatar :member="row" class="av-thumb" />
            <div class="member-meta">
              <b>{{ row.name }}</b>
              <small>
                {{
                  [
                    row.role,
                    row.city || 'Indonesia',
                    row.project_count != null ? `${row.project_count} proyek` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')
                }}
              </small>
            </div>
          </div>
        </template>

        <template #cell-role="{ row }">
          <span class="role-pill" :class="row.tone || 'blue'">
            {{ ROLE_LABELS[row.role_key] ?? row.role_key }}
          </span>
        </template>

        <template #cell-available="{ row }">
          <div class="avail-cell">
            <StatusBadge kind="member" :status="Boolean(row.available)" />
            <button
              type="button"
              class="switch"
              :class="{ on: Boolean(row.available) }"
              role="switch"
              :aria-checked="Boolean(row.available)"
              :aria-label="`Ketersediaan ${row.name}`"
              :disabled="busyId === row.id"
              @click="handleToggleAvailable(row)"
            ></button>
          </div>
        </template>

        <template #cell-actions="{ row, index }">
          <div class="acts">
            <template v-if="canReorder">
              <button
                type="button"
                class="iconbtn"
                :disabled="index === 0 || busyId === row.id"
                :aria-label="`Naikkan urutan ${row.name}`"
                title="Naikkan urutan"
                @click="moveMember(index, index - 1)"
              >
                <AppIcon name="chevU" :size="17" />
              </button>
              <button
                type="button"
                class="iconbtn"
                :disabled="index === sortedMembers.length - 1 || busyId === row.id"
                :aria-label="`Turunkan urutan ${row.name}`"
                title="Turunkan urutan"
                @click="moveMember(index, index + 1)"
              >
                <AppIcon name="chevD" :size="17" />
              </button>
            </template>
            <RouterLink
              :to="{ name: 'admin-member-edit', params: { id: row.id } }"
              class="iconbtn"
              :aria-label="`Ubah ${row.name}`"
              title="Ubah"
            >
              <AppIcon name="edit" :size="18" />
            </RouterLink>
            <RouterLink
              v-if="row.slug"
              :to="{ name: 'member-detail', params: { slug: row.slug } }"
              class="iconbtn"
              :aria-label="`Lihat profil ${row.name}`"
              title="Lihat profil"
            >
              <AppIcon name="arrowUR" :size="18" />
            </RouterLink>
            <button
              type="button"
              class="iconbtn delete-btn"
              :disabled="busyId === row.id"
              :aria-label="`Hapus ${row.name}`"
              title="Hapus"
              @click="deleteTarget = row"
            >
              <AppIcon name="trash" :size="18" />
            </button>
          </div>
        </template>
      </AdminTable>
      </template>
    </UiState>

    <AppModal :open="Boolean(deleteTarget)" title="Hapus anggota ini?" @close="deleteTarget = null">
      <p class="sb2">
        Profil <strong>{{ deleteTarget?.name }}</strong> akan dihapus dari daftar. Kamu punya 6 detik
        untuk mengurungkannya.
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

.filtered-empty {
  padding: var(--space-6) 0;
  display: grid;
  justify-items: start;
  gap: var(--space-3);
  border-top: 1.5px solid var(--color-ink);
  color: var(--color-muted);
  font-weight: var(--weight-semibold);
}

.member-cell {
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

.av-thumb {
  width: 48px;
  height: 54px;
  border-radius: var(--radius-md);
  flex: none;
}

.member-meta {
  min-width: 0;
}

.member-meta b {
  display: block;
  font-weight: 700;
}

.member-meta small {
  display: block;
  color: var(--color-muted);
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
}

.role-pill {
  display: inline-flex;
  align-items: center;
  height: 26px;
  padding: 0 10px;
  border-radius: var(--radius-pill);
  font-size: var(--text-xs);
  font-weight: 700;
  color: var(--color-on-accent);
  background: var(--color-accent-blue);
}

.role-pill.sage {
  background: var(--color-accent-sage);
}

.role-pill.lime {
  background: var(--color-accent-lime);
}

.avail-cell {
  display: inline-flex;
  align-items: center;
  gap: var(--space-3);
}

.switch {
  width: 48px;
  height: 28px;
  border-radius: var(--radius-pill);
  border: 0;
  background: var(--color-line-strong);
  position: relative;
  cursor: pointer;
  transition: background var(--duration-base);
  flex: none;
}

.switch::after {
  content: '';
  position: absolute;
  top: 3px;
  left: 3px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--palette-white);
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.3);
  transition: transform var(--duration-slow) var(--ease-spring);
}

.switch.on {
  background: var(--color-primary);
}

.switch.on::after {
  transform: translateX(20px);
}

.switch:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.acts {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 2px;
}

.iconbtn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.iconbtn.delete-btn:hover {
  color: var(--color-danger);
}

.sb2 {
  color: var(--color-muted);
}

@media (prefers-reduced-motion: reduce) {
  .switch,
  .switch::after {
    transition: none;
  }
}
</style>
