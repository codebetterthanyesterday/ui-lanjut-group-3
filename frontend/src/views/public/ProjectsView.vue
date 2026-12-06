<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import CategoryFilter from '@/components/CategoryFilter.vue'
import EmptyState from '@/components/EmptyState.vue'
import ProjectCard from '@/components/ProjectCard.vue'
import UiState from '@/components/UiState.vue'
import PageBreadcrumb from '@/components/public/PageBreadcrumb.vue'
import { useProjects } from '@/composables/useProjects'

const route = useRoute()
const router = useRouter()

const {
  projects,
  meta,
  loading,
  loaded,
  error,
  search,
  category,
  sortedProjects,
  categories,
  resetFilters,
  fetchProjects,
} = useProjects()

// Simpan daftar semua kategori dari muatan awal agar tab kategori tetap lengkap
// walaupun API memfilter ulang dengan query ?category=.
const cachedCategories = ref([])
const cachedTotal = ref(null)

const categoryOptions = computed(() => {
  const list = cachedCategories.value.length ? cachedCategories.value : categories.value
  const allCount = cachedTotal.value ?? meta.value?.total ?? projects.value.length
  return [
    { value: 'all', label: 'Semua', count: allCount },
    ...list.map((item) => ({ value: item.slug, label: item.name, count: item.count })),
  ]
})

const hasCategoryTabs = computed(() => categoryOptions.value.length > 1)

const subtitle = computed(() => {
  const total = cachedTotal.value ?? meta.value?.total
  if (!loaded.value || total == null) return 'Katalog proyek yang pernah dikerjakan tim.'
  return `${total} proyek terbit: web app, mobile, desain, sampai API.`
})

async function loadProjects(selectedCategory = category.value) {
  const query = selectedCategory && selectedCategory !== 'all' ? { category: selectedCategory } : {}
  const payload = await fetchProjects(query)
  if (payload && (!selectedCategory || selectedCategory === 'all')) {
    cachedCategories.value = categories.value
    cachedTotal.value = payload.meta?.total ?? payload.data?.length ?? 0
  }
  return payload
}

function selectCategory(nextCategory) {
  if (category.value === nextCategory) return
  category.value = nextCategory
  const nextQuery = { ...route.query }
  if (nextCategory && nextCategory !== 'all') nextQuery.category = nextCategory
  else delete nextQuery.category
  router.replace({ query: nextQuery })
  loadProjects(nextCategory)
}

function clearFilters() {
  const wasFilteredByCategory = category.value !== 'all'
  resetFilters()
  if (route.query.category) {
    const nextQuery = { ...route.query }
    delete nextQuery.category
    router.replace({ query: nextQuery })
  }
  if (wasFilteredByCategory) loadProjects('all')
}

onMounted(() => {
  const initialCategory =
    typeof route.query.category === 'string' && route.query.category ? route.query.category : 'all'
  category.value = initialCategory
  loadProjects(initialCategory)
})
</script>

<template>
  <section class="page wrap">
    <PageBreadcrumb />
    <h1 class="ptitle">Karya<br /><span class="thin">kami.</span></h1>

    <div class="psub">
      <p>{{ subtitle }}</p>
    </div>

    <div class="tools">
      <label class="search">
        <span class="sr-only">Cari proyek</span>
        <AppIcon name="search" :size="20" />
        <input
          v-model="search"
          type="search"
          placeholder="Cari proyek atau teknologi"
          aria-label="Cari proyek atau teknologi"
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
        v-if="hasCategoryTabs"
        :model-value="category"
        :options="categoryOptions"
        @update:model-value="selectCategory"
      />
    </div>

    <UiState
      :loading="loading || (!loaded && !error)"
      :error="error"
      :empty="projects.length === 0 && category === 'all'"
      skeleton="works"
      error-title="Gagal memuat karya"
      empty-title="Belum ada karya"
      empty-text="Karya yang sudah diterbitkan akan muncul di sini."
      empty-icon="grid"
      @retry="loadProjects()"
    >
      <EmptyState
        v-if="sortedProjects.length === 0"
        title="Proyek tidak ditemukan"
        text="Belum ada proyek yang cocok dengan pencarian atau kategori yang dipilih."
      >
        <AppButton variant="ghost" @click="clearFilters">Hapus filter</AppButton>
      </EmptyState>

      <div v-else class="works list">
        <ProjectCard
          v-for="project in sortedProjects"
          :key="project.slug || project.id"
          :project="project"
        />
      </div>
    </UiState>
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
  font-size: var(--text-md);
  color: var(--color-muted);
  max-width: 44ch;
  line-height: 1.45;
}

.tools {
  display: flex;
  flex-wrap: wrap;
  gap: 14px 28px;
  align-items: center;
  justify-content: space-between;
  margin-block: var(--space-6) var(--space-3);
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
  font-size: var(--text-md);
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

.works {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
  gap: clamp(32px, 4vw, 56px) 28px;
  margin-top: var(--space-6);
}

@media (max-width: 900px) {
  .psub p {
    font-size: var(--text-base);
  }

  .search {
    flex-basis: 100%;
  }
}
</style>
