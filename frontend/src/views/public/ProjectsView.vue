<script setup>
import { onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import UiState from '@/components/UiState.vue'
import { useProjects } from '@/composables/useProjects'

const { projects, loading, loaded, error, fetchProjects } = useProjects()

onMounted(() => fetchProjects())
</script>

<template>
  <section class="page wrap">
    <h1>Karya</h1>
    <p>Katalog proyek yang pernah dikerjakan tim.</p>

    <UiState
      :loading="loading || (!loaded && !error)"
      :error="error"
      :empty="projects.length === 0"
      skeleton="works"
      error-title="Gagal memuat karya"
      empty-title="Belum ada karya"
      empty-text="Karya yang sudah diterbitkan akan muncul di sini."
      empty-icon="grid"
      @retry="fetchProjects()"
    >
      <!-- Tampilan daftar sementara; katalog karya dibuat di epic E3 -->
      <ul class="list">
        <li v-for="p in projects" :key="p.slug">
          <RouterLink :to="{ name: 'project-detail', params: { slug: p.slug } }">
            {{ p.title }}
          </RouterLink>
          <span class="muted">{{ p.summary }}</span>
        </li>
      </ul>
    </UiState>
  </section>
</template>

<style scoped>
.page {
  padding-block: 12px 96px;
}

h1 + p {
  color: var(--color-muted);
  margin-bottom: var(--space-5);
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.list li {
  display: grid;
  gap: var(--space-1);
  padding: var(--space-4) 0;
  border-bottom: 1.5px solid var(--color-line-strong);
}

.list a {
  font-weight: var(--weight-bold);
  font-size: var(--text-lg);
  text-decoration: none;
}

.muted {
  color: var(--color-muted);
}
</style>
