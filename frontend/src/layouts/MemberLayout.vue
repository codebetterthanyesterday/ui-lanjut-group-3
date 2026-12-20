<script setup>
import { useRouter } from 'vue-router'
import { useAuth } from '@/composables/useAuth'
import ThemeToggle from '@/components/ThemeToggle.vue'
import AppButton from '@/components/AppButton.vue'
import '@/assets/portal.css'
const { user, logout } = useAuth()
const router = useRouter()
const links = {
  '': 'Ikhtisar',
  profile: 'Profil saya',
  projects: 'Proyek',
  media: 'Media',
  preview: 'Pratinjau',
  history: 'Riwayat',
  account: 'Akun',
}
async function leave() {
  if (await router.push('/')) return
  await logout()
  await router.replace('/login')
}
</script>
<template>
  <div class="portal shell">
    <aside>
      <RouterLink to="/" class="brand">3’s Studio</RouterLink>
      <nav aria-label="Portal anggota">
        <RouterLink
          v-for="(title, path) in links"
          :key="path"
          :to="path ? '/member/' + path : '/member'"
          >{{ title }}</RouterLink
        >
        <RouterLink v-if="user?.role === 'admin'" to="/admin">Admin</RouterLink>
      </nav>
      <div class="actions">
        <ThemeToggle /><AppButton variant="soft" @click="leave">Keluar</AppButton>
      </div>
    </aside>
    <main><RouterView :key="$route.path" /></main>
  </div>
</template>
