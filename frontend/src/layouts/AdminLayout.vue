<script setup>
import { RouterLink, RouterView } from 'vue-router'

const links = [
  { to: { name: 'admin-dashboard' }, label: 'Ikhtisar' },
  { to: { name: 'admin-projects' }, label: 'Proyek' },
  { to: { name: 'admin-members' }, label: 'Anggota' },
  { to: { name: 'admin-messages' }, label: 'Pesan' },
  { to: { name: 'admin-media' }, label: 'Media' },
  { to: { name: 'admin-account' }, label: 'Akun' },
]
</script>

<template>
  <div class="admin-layout">
    <aside class="admin-rail">
      <RouterLink :to="{ name: 'admin-dashboard' }" class="brand">CMS Kelompok 3</RouterLink>
      <nav aria-label="Navigasi admin">
        <RouterLink v-for="link in links" :key="link.label" :to="link.to">
          {{ link.label }}
        </RouterLink>
      </nav>
      <RouterLink :to="{ name: 'home' }" class="back">Lihat situs</RouterLink>
    </aside>

    <main class="admin-pane">
      <RouterView />
    </main>
  </div>
</template>

<style scoped>
.admin-layout {
  min-height: 100vh;
  display: grid;
  grid-template-columns: 220px 1fr;
}

.admin-rail {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  padding: 1.5rem 1rem;
}

.admin-rail nav {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.admin-rail a.router-link-active {
  font-weight: 700;
}

.admin-rail .back {
  margin-top: auto;
}

.admin-pane {
  padding: 1.5rem;
  min-width: 0;
}

@media (max-width: 768px) {
  .admin-layout {
    grid-template-columns: 1fr;
  }

  .admin-rail nav {
    flex-direction: row;
    flex-wrap: wrap;
  }
}
</style>
