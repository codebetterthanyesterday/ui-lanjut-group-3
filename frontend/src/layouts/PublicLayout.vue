<script setup>
import { RouterLink, RouterView } from 'vue-router'

const links = [
  { to: { name: 'home' }, label: 'Beranda' },
  { to: { name: 'about' }, label: 'Tentang' },
  { to: { name: 'team' }, label: 'Tim' },
  { to: { name: 'projects' }, label: 'Proyek' },
  { to: { name: 'contact' }, label: 'Kontak' },
]
</script>

<template>
  <div class="public-layout">
    <header class="site-header">
      <RouterLink :to="{ name: 'home' }" class="brand">Kelompok 3</RouterLink>
      <nav aria-label="Navigasi utama">
        <RouterLink v-for="link in links" :key="link.label" :to="link.to">
          {{ link.label }}
        </RouterLink>
      </nav>
    </header>

    <main class="site-main">
      <RouterView />
    </main>

    <footer class="site-footer">
      <small>&copy; {{ new Date().getFullYear() }} Kelompok 3 · Pengembangan UI Lanjut</small>
    </footer>
  </div>
</template>

<style scoped>
.public-layout {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.site-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem 1.5rem;
}

.site-header nav {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
}

.site-header a.router-link-exact-active {
  font-weight: 700;
}

.site-main {
  flex: 1;
  padding: 1.5rem;
}

.site-footer {
  padding: 1rem 1.5rem;
}
</style>
