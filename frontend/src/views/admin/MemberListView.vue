<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import AppButton from '@/components/AppButton.vue'
import BaseButton from '@/components/BaseButton.vue'
import ActionMenu from '@/components/admin/ActionMenu.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppModal from '@/components/AppModal.vue'
import CategoryFilter from '@/components/CategoryFilter.vue'
import MemberAvatar from '@/components/MemberAvatar.vue'
import UiState from '@/components/UiState.vue'
import AdminTable from '@/components/admin/AdminTable.vue'
import FilterBar from '@/components/admin/FilterBar.vue'
import { MEMBER_ROLES, useMembers } from '@/composables/useMembers'
import { useRowActions } from '@/composables/useRowActions'
import { useToast } from '@/composables/useToast'
import { useTouch } from '@/composables/useTouch'

const touch = useTouch()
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

const { isBusy, run } = useRowActions()
const WAIT = 'Tunggu perubahan sebelumnya selesai disimpan.'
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
    short: 'Peran',
    defaultValue: 'all',
    options: [
      { value: 'all', label: 'Semua peran' },
      ...MEMBER_ROLES.map((r) => ({ value: r.value, label: r.label })),
    ],
  },
  {
    key: 'sort',
    label: 'Urutkan anggota',
    short: 'Urutkan',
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

const availabilityTabs = computed(() => {
  const available = members.value.filter((member) => member.available).length
  return [
    { value: 'all', label: 'Semua', count: members.value.length },
    { value: 'available', label: 'Tersedia', count: available },
    { value: 'busy', label: 'Sibuk', count: members.value.length - available },
  ]
})

const columns = [
  { key: 'member', label: 'Anggota' },
  { key: 'role', label: 'Peran' },
  { key: 'available', label: 'Ketersediaan', mobile: true },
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

const reordering = computed(() => isBusy('urutan'))
const moveMember = (from, to) => run('urutan', () => saveOrder(from, to))

async function saveOrder(fromIndex, toIndex) {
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
  if (isBusy(row.id)) return
  const updated = await run(row.id, () => toggleAvailability(row.id, !row.available))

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
      <h1>Anggota</h1>
      <AppButton :to="{ name: 'admin-member-new' }" icon="plus">Tambah anggota</AppButton>
    </header>

    <div class="leaf">
      <FilterBar
        v-model="filters"
        :fields="filterFields"
        search-placeholder="Cari nama, peran, kota, atau skill"
        @reset="resetFilters"
      >
        <template #tabs>
          <CategoryFilter
            v-model="availability"
            :options="availabilityTabs"
            label="Filter ketersediaan"
          />
        </template>
      </FilterBar>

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
          <AppButton variant="soft" @click="resetFilters">Hapus filter</AppButton>
        </div>

        <template v-else>
          <AdminTable
            :columns="columns"
            :rows="sortedMembers"
            :draggable-rows="canReorder && !reordering"
            caption="Daftar anggota tim"
            @reorder="({ fromIndex, toIndex }) => moveMember(fromIndex, toIndex)"
          >
            <template #cell-member="{ row }">
              <RouterLink
                :to="{ name: 'admin-member-edit', params: { id: row.id } }"
                class="member-cell"
                draggable="false"
              >
                <MemberAvatar :member="row" round class="av-thumb" />
                <span class="line-text">
                  <b>{{ row.name }}</b>
                  <small>
                    {{
                      [
                        row.role,
                        row.city,
                        row.project_count != null ? `${row.project_count} proyek` : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')
                    }}
                  </small>
                </span>
              </RouterLink>
            </template>

            <template #cell-role="{ row }">
              <span class="line-meta">{{ ROLE_LABELS[row.role_key] ?? row.role_key }}</span>
            </template>

            <template #cell-available="{ row }">
              <div class="avail-cell">
                <BaseButton
                  class="switch"
                  role="switch"
                  :aria-checked="Boolean(row.available)"
                  :aria-label="`Ketersediaan ${row.name}`"
                  :loading="isBusy(row.id)"
                  @click="handleToggleAvailable(row)"
                />
                {{ row.available ? 'Tersedia' : 'Sibuk' }}
              </div>
            </template>

            <template #cell-actions="{ row, index }">
              <ActionMenu :label="`Aksi ${row.name}`">
                <RouterLink
                  :to="{ name: 'admin-member-edit', params: { id: row.id } }"
                  :aria-label="`Ubah ${row.name}`"
                >
                  <AppIcon name="edit" :size="18" />Ubah
                </RouterLink>
                <RouterLink
                  v-if="row.slug"
                  :to="{ name: 'member-detail', params: { slug: row.slug } }"
                  :aria-label="`Lihat profil ${row.name}`"
                >
                  <AppIcon name="arrowUR" :size="18" />Lihat profil
                </RouterLink>
                <template v-if="canReorder">
                  <BaseButton
                    :disabled="index === 0 || reordering"
                    :disabled-reason="reordering ? WAIT : 'Sudah di urutan pertama.'"
                    :aria-label="`Naikkan urutan ${row.name}`"
                    @click="moveMember(index, index - 1)"
                  >
                    <AppIcon name="chevU" :size="18" />Naikkan urutan
                  </BaseButton>
                  <BaseButton
                    :disabled="index === sortedMembers.length - 1 || reordering"
                    :disabled-reason="reordering ? WAIT : 'Sudah di urutan terakhir.'"
                    :aria-label="`Turunkan urutan ${row.name}`"
                    @click="moveMember(index, index + 1)"
                  >
                    <AppIcon name="chevD" :size="18" />Turunkan urutan
                  </BaseButton>
                </template>
                <hr />
                <BaseButton
                  class="danger delete-btn"
                  :disabled="isBusy(row.id)"
                  :disabled-reason="WAIT"
                  :aria-label="`Hapus ${row.name}`"
                  @click="deleteTarget = row"
                >
                  <AppIcon name="trash" :size="18" />Hapus
                </BaseButton>
              </ActionMenu>
            </template>
          </AdminTable>

          <p v-if="canReorder" class="leaf-note reorder-hint">
            {{
              touch
                ? 'Ketuk ⋯ pada anggota untuk mengatur urutan tampil di halaman Tim.'
                : 'Seret baris untuk mengatur urutan tampil di halaman Tim.'
            }}
          </p>
        </template>
      </UiState>
    </div>

    <AppModal :open="Boolean(deleteTarget)" title="Hapus anggota ini?" @close="deleteTarget = null">
      <p class="sb2">
        Profil <strong>{{ deleteTarget?.name }}</strong> akan dihapus dari daftar. Kamu punya 6
        detik untuk mengurungkannya.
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
.member-cell {
  display: flex;
  align-items: center;
  gap: 14px;
  text-decoration: none;
}

.av-thumb {
  flex: none;
  width: 40px;
  height: 40px;
}

.avail-cell {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
}

@media (max-width: 860px) {
  .avail-cell {
    margin: 8px 0 0 54px;
  }
}
</style>
