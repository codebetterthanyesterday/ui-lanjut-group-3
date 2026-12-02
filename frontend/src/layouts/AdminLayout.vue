<script setup>
import { RouterLink, RouterView, useRouter } from 'vue-router'
import { useAuth } from '@/composables/useAuth'

const router = useRouter()
const { user, logout } = useAuth()

async function handleLogout() {
  await logout()
  router.replace({ name: 'admin-login' })
}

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
      <div class="session">
        <span v-if="user" class="who">{{ user.name }}</span>
        <RouterLink :to="{ name: 'home' }">Lihat situs</RouterLink>
        <button type="button" class="logout" @click="handleLogout">Keluar</button>
      </div>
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

.session {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.5rem;
}

.logout {
  font: inherit;
  cursor: pointer;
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
