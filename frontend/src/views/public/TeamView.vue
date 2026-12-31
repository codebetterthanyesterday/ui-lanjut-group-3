<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import CategoryFilter from '@/components/CategoryFilter.vue'
import EmptyState from '@/components/EmptyState.vue'
import MemberAvatar from '@/components/MemberAvatar.vue'
import MemberCard from '@/components/MemberCard.vue'
import UiState from '@/components/UiState.vue'
import PageBreadcrumb from '@/components/public/PageBreadcrumb.vue'
import { useAuth } from '@/composables/useAuth'
import { getSkillName, useMembers } from '@/composables/useMembers'
import { usePageContent } from '@/composables/usePageContent'
import { getDefaults } from '@/content'

const COUNT_WORDS = [
  'Tim',
  'Satu',
  'Dua',
  'Tiga',
  'Empat',
  'Lima',
  'Enam',
  'Tujuh',
  'Delapan',
  'Sembilan',
  'Sepuluh',
]

// Pengunjung tidak bisa membuka panel, jadi tombolnya tidak ditawarkan.
const { isAuthenticated, user } = useAuth()
const isAdmin = computed(() => isAuthenticated.value && user.value?.role !== 'member')

const {
  members,
  loading,
  loaded,
  error,
  search,
  roleKey,
  sortBy,
  availableCount,
  roles,
  sortedMembers,
  resetFilters,
  fetchMembers,
} = useMembers()

const { content } = usePageContent('team')
const page = computed(() => content.value)

// Selama judul masih bawaan ("Tim kami."), judul berubah otomatis menjadi "Enam orang." dst.
// Judul yang diisi dari CMS selalu dipakai apa adanya.
const DEFAULT_INTRO = getDefaults('team').intro
const countTitle = computed(() => {
  const { title, title_thin } = page.value.intro
  const n = members.value.length
  if (title !== DEFAULT_INTRO.title || title_thin !== DEFAULT_INTRO.title_thin) return null
  if (!loaded.value || n === 0 || n >= COUNT_WORDS.length) return null
  return { lead: COUNT_WORDS[n], sub: 'orang.' }
})
const titleLead = computed(() => countTitle.value?.lead ?? page.value.intro.title)
const titleSub = computed(() => countTitle.value?.sub ?? page.value.intro.title_thin)

const roleOptions = computed(() => [
  { value: 'all', label: 'Semua', count: members.value.length },
  ...roles.value.map((r) => ({ value: r.key, label: r.label, count: r.count })),
])

const activeRoleLabel = computed(
  () => roles.value.find((r) => r.key === roleKey.value)?.label ?? '',
)

const hasRoleTabs = computed(() => roleOptions.value.length > 1)

// Preview kartu melayang mengikuti kursor di desktop (pointer: fine).
const peekMember = ref(null)
const peekEl = ref(null)

const peekSkills = computed(() =>
  (peekMember.value?.skills ?? []).slice(0, 2).map(getSkillName).filter(Boolean).join(' · '),
)

let x = 0
let y = 0
let cx = 0
let cy = 0
let raf = 0

function movePeek(event) {
  x = event.clientX
  y = event.clientY
}

function tickPeek() {
  cx += (x - cx) * 0.14
  cy += (y - cy) * 0.14
  if (peekEl.value) {
    peekEl.value.style.transform = `translate(${cx + 28}px, ${cy - 150}px) rotate(${(x - cx) * 0.04}deg)`
  }
  raf = requestAnimationFrame(tickPeek)
}

onMounted(() => {
  fetchMembers()
  const finePointer =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(pointer: fine)').matches &&
    !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (finePointer) {
    raf = requestAnimationFrame(tickPeek)
  }
})

onUnmounted(() => {
  if (raf) cancelAnimationFrame(raf)
})
</script>

<template>
  <section class="page wrap">
    <PageBreadcrumb />
    <h1 class="ptitle">
      {{ titleLead }}<br /><span class="thin">{{ titleSub }}</span>
    </h1>

    <div class="psub">
      <p>
        {{ page.intro.lede }}
        <template v-if="loaded">{{ availableCount }} sedang menerima proyek baru.</template>
      </p>

      <label v-if="members.length > 1" class="sort-ctl">
        <span class="sr-only">Urutkan anggota</span>
        <select v-model="sortBy" aria-label="Urutkan anggota">
          <option value="order">Urutan tim</option>
          <option value="name-asc">Nama A–Z</option>
          <option value="name-desc">Nama Z–A</option>
          <option value="available-first">Tersedia dulu</option>
          <option value="projects-desc">Karya terbanyak</option>
        </select>
      </label>
    </div>

    <div class="tools">
      <label class="search">
        <span class="sr-only">Cari anggota</span>
        <AppIcon name="search" :size="20" />
        <input
          v-model="search"
          type="search"
          placeholder="Cari nama atau skill"
          aria-label="Cari nama atau skill"
        />
        <button
          v-if="search"
          type="button"
          class="iconbtn"
          aria-label="Hapus pencarian"
          @click="search = ''"
        >
          <AppIcon name="x" :size="18" />
        </button>
      </label>

      <CategoryFilter
        v-if="hasRoleTabs"
        v-model="roleKey"
        :options="roleOptions"
        label="Filter peran"
      />
    </div>

    <UiState
      :loading="loading || (!loaded && !error)"
      :error="error"
      :empty="members.length === 0"
      :rows="5"
      :error-title="page.states.error_title"
      :empty-title="page.states.empty_title"
      :empty-text="page.states.empty_text"
      empty-icon="users"
      @retry="fetchMembers"
    >
      <template #empty-actions>
        <AppButton v-if="isAdmin" :to="{ name: 'admin-members' }" variant="ghost">
          Buka dashboard
        </AppButton>
      </template>

      <EmptyState
        v-if="sortedMembers.length === 0"
        title="Tidak ada yang cocok"
        :text="`Tidak ada anggota untuk “${search || activeRoleLabel}”. Coba kata lain atau hapus filter.`"
      >
        <AppButton variant="ghost" @click="resetFilters">Hapus filter</AppButton>
      </EmptyState>

      <div v-else class="idx list" @mousemove="movePeek">
        <MemberCard
          v-for="(m, i) in sortedMembers"
          :key="m.slug || m.id"
          :member="m"
          :no="i + 1"
          @peek="peekMember = $event"
        />
      </div>
    </UiState>

    <div
      ref="peekEl"
      class="peek"
      :style="{ opacity: peekMember ? 1 : 0, scale: peekMember ? 1 : 0.6 }"
      aria-hidden="true"
    >
      <template v-if="peekMember">
        <MemberAvatar :member="peekMember" />
        <div class="pk">
          <b v-if="peekSkills">{{ peekSkills }}</b>
          <b v-else>{{ peekMember.role }}</b>
          <span>
            <template v-if="peekMember.city">{{ peekMember.city }} · </template
            >{{ peekMember.project_count ?? 0 }} proyek aktif
          </span>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.psub {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--space-4);
  align-items: flex-end;
  margin-top: var(--space-6);
  padding-bottom: var(--space-5);
  border-bottom: 1.5px solid var(--color-ink);
}

.psub p {
  font-size: 19px;
  max-width: 44ch;
  line-height: 1.45;
}

/* appearance: none agar Safari memakai bentuk pil yang sama, bukan tombol bawaan sistem. */
.sort-ctl select {
  appearance: none;
  height: 38px;
  padding: 0 36px 0 16px;
  border: 1.5px solid var(--color-line-strong);
  border-radius: var(--radius-pill);
  background: var(--color-surface)
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%23888' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round' viewBox='0 0 24 24'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")
    no-repeat right 13px center;
  color: var(--color-ink);
  font-size: var(--text-sm);
  font-weight: var(--weight-bold);
  cursor: pointer;
}

.sort-ctl select:focus-visible {
  outline: 2px solid var(--color-ink);
  outline-offset: 2px;
}

.tools {
  display: flex;
  flex-wrap: wrap;
  gap: 14px 28px;
  align-items: center;
  justify-content: space-between;
  margin-block: 26px 10px;
}

.search {
  position: relative;
  flex: 0 1 380px;
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--color-muted);
  border-bottom: 1.5px solid var(--color-line-strong);
  transition: border-color var(--duration-base);
}

.search:focus-within {
  border-color: var(--color-ink);
  color: var(--color-ink);
}

.search input {
  flex: 1;
  min-width: 0;
  height: 50px;
  border: 0;
  background: transparent;
  color: var(--color-ink);
  font-size: 19px;
  font-weight: var(--weight-semibold);
  outline: none;
}

.search input::placeholder {
  color: var(--color-muted);
  font-weight: var(--weight-regular);
}

.search input::-webkit-search-cancel-button {
  display: none;
}

.idx {
  margin-top: 14px;
  position: relative;
}

.peek {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 30;
  width: 230px;
  pointer-events: none;
  border-radius: var(--radius-xl);
  overflow: hidden;
  box-shadow: var(--shadow-pop);
  transform-origin: center;
  transition:
    opacity 0.25s,
    scale 0.35s var(--ease-spring);
}

.peek :deep(.av) {
  width: 100%;
  height: 270px;
  display: block;
}

.peek .pk {
  background: var(--palette-dark);
  color: var(--palette-paper);
  padding: 12px 14px;
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
}

.peek .pk b {
  color: var(--palette-lime);
  display: block;
  font-size: 15px;
}

/* 16px: di bawah itu Safari iOS dan iPadOS memperbesar halaman saat pilihan disentuh. */
@media (max-width: 900px), (pointer: coarse) {
  .psub select {
    min-height: 44px;
    font-size: var(--text-base);
  }
}

@media (max-width: 900px) {
  .psub p {
    font-size: 17px;
  }

  .search {
    flex-basis: 100%;
  }
}

@media (pointer: coarse) {
  .peek {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .peek {
    transition: none;
  }
}
</style>
