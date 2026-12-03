<script setup>
import { onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import AppButton from '@/components/AppButton.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import UiState from '@/components/UiState.vue'
import { useMembers } from '@/composables/useMembers'

const { members, loading, loaded, error, fetchMembers } = useMembers()

onMounted(fetchMembers)
</script>

<template>
  <section class="page wrap">
    <h1>Tim</h1>
    <p>Daftar anggota tim beserta peran masing-masing.</p>

    <!-- Belum pernah berhasil dimuat dan belum error = masih memuat (skeleton) -->
    <UiState
      :loading="loading || (!loaded && !error)"
      :error="error"
      :empty="members.length === 0"
      :rows="5"
      error-title="Gagal memuat anggota"
      empty-title="Belum ada anggota"
      empty-text="Tambahkan anggota dari dashboard admin."
      empty-icon="users"
      @retry="fetchMembers"
    >
      <template #empty-actions>
        <AppButton :to="{ name: 'admin-members' }" variant="ghost">Buka dashboard</AppButton>
      </template>

      <!-- Tampilan daftar sementara; desain indeks tim dibuat di E5-04 -->
      <ul class="list">
        <li v-for="m in members" :key="m.slug">
          <RouterLink :to="{ name: 'member-detail', params: { slug: m.slug } }">{{
            m.name
          }}</RouterLink>
          <span class="muted">{{ m.role }}</span>
          <StatusBadge kind="member" :status="Boolean(m.available)" />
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
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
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
  flex: 1;
}
</style>
