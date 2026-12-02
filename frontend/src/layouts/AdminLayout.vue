<script setup>
import { computed, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb.vue'
import { useAuth } from '@/composables/useAuth'
import { useBreadcrumb, resetBreadcrumbLabel } from '@/composables/useBreadcrumb'

const route = useRoute()
const router = useRouter()
const { user, logout } = useAuth()
const { items: breadcrumb } = useBreadcrumb()

// label: teks di rail, short: teks pendek di dock HP
const tabs = [
  { name: 'admin-dashboard', label: 'Ikhtisar', short: 'Ikhtisar', icon: 'chart' },
  { name: 'admin-projects', label: 'Proyek', short: 'Proyek', icon: 'grid' },
  { name: 'admin-members', label: 'Anggota', short: 'Anggota', icon: 'users' },
  { name: 'admin-messages', label: 'Pesan', short: 'Pesan', icon: 'inbox' },
  { name: 'admin-media', label: 'Media', short: 'Media', icon: 'image' },
]

/** Tab aktif juga untuk halaman turunannya (editor proyek -> tab Proyek). */
function isActive(name) {
  return route.name === name || route.meta.parent === name
}

const initial = computed(() => (user.value?.name ?? 'A').trim().charAt(0).toUpperCase())

// Label dinamis breadcrumb milik halaman sebelumnya tidak boleh terbawa.
watch(() => route.fullPath, resetBreadcrumbLabel)

async function handleLogout() {
  await logout()
  router.replace({ name: 'admin-login' })
}
</script>

<template>
  <div class="admin-layout">
    <!-- Desktop: rail kiri -->
    <aside class="admin-rail" aria-label="Menu admin">
      <RouterLink :to="{ name: 'admin-dashboard' }" class="brand">CMS Kelompok 3</RouterLink>

      <nav class="rail-nav" aria-label="Navigasi admin">
        <RouterLink
          v-for="tab in tabs"
          :key="tab.name"
          :to="{ name: tab.name }"
          :class="{ active: isActive(tab.name) }"
          :aria-current="isActive(tab.name) ? 'page' : undefined"
        >
          <AppIcon :name="tab.icon" />
          {{ tab.label }}
        </RouterLink>
      </nav>

      <nav class="rail-nav secondary" aria-label="Tautan lain">
        <RouterLink :to="{ name: 'admin-account' }" :class="{ active: isActive('admin-account') }">
          <AppIcon name="user" />
          Akun
        </RouterLink>
        <RouterLink :to="{ name: 'home' }">
          <AppIcon name="globe" />
          Lihat situs
        </RouterLink>
      </nav>

      <div class="me">
        <span class="avatar" aria-hidden="true">{{ initial }}</span>
        <div class="who">
          <b>{{ user?.name ?? 'Admin' }}</b>
          <small v-if="user?.email">{{ user.email }}</small>
        </div>
        <button
          type="button"
          class="icon-btn logout"
          aria-label="Keluar"
          title="Keluar"
          @click="handleLogout"
        >
          <AppIcon name="logout" :size="19" />
        </button>
      </div>
    </aside>

    <!-- HP: app bar atas -->
    <header class="admin-appbar">
      <RouterLink :to="{ name: 'admin-dashboard' }" class="brand" aria-label="Ikhtisar">
        CMS
      </RouterLink>
      <span class="appbar-title">{{ route.meta.title }}</span>
      <RouterLink :to="{ name: 'admin-account' }" class="icon-btn" aria-label="Akun">
        <AppIcon name="user" />
      </RouterLink>
      <button type="button" class="icon-btn logout" aria-label="Keluar" @click="handleLogout">
        <AppIcon name="logout" />
      </button>
    </header>

    <main class="admin-pane">
      <AdminBreadcrumb :items="breadcrumb" class="pane-crumbs" />
      <RouterView />
    </main>

    <!-- HP: dock bawah -->
    <nav class="admin-dock" aria-label="Navigasi admin (HP)">
      <RouterLink
        v-for="tab in tabs"
        :key="tab.name"
        :to="{ name: tab.name }"
        :class="{ active: isActive(tab.name) }"
        :aria-label="tab.label"
        :aria-current="isActive(tab.name) ? 'page' : undefined"
      >
        <AppIcon :name="tab.icon" :size="21" />
        <span class="dock-label">{{ tab.short }}</span>
      </RouterLink>
    </nav>
  </div>
</template>

<style scoped>
/*
 * Warna sementara mengikuti palet prototype. Ganti dengan variabel dari token desain
 * (tugas modul-2/design-token) begitu sudah tersedia.
 */
.admin-layout {
  --admin-ink: #212121;
  --admin-paper: #f6f5fa;
  --admin-lime: #eff0a3;
  --admin-muted: #a6a6ad;
  --admin-ease: cubic-bezier(0.22, 1, 0.36, 1);

  display: grid;
  grid-template-columns: 270px minmax(0, 1fr);
  min-height: 100vh;
}

/* ---------- rail (desktop) ---------- */
.admin-rail {
  position: sticky;
  top: 0;
  height: 100vh;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 24px 16px 18px;
  background: var(--admin-ink);
  color: var(--admin-paper);
}

.brand {
  font-weight: 900;
  letter-spacing: -0.02em;
  text-decoration: none;
  color: inherit;
}

.admin-rail .brand {
  padding: 0 10px 26px;
  font-size: 20px;
}

.rail-nav {
  display: grid;
  gap: 3px;
}

.rail-nav.secondary {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid rgb(255 255 255 / 0.1);
}

.rail-nav a {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 48px;
  padding: 0 14px;
  border-radius: 14px;
  font-weight: 700;
  color: var(--admin-muted);
  text-decoration: none;
  transition:
    background 0.25s,
    color 0.25s;
}

.rail-nav a:hover {
  background: rgb(255 255 255 / 0.06);
  color: var(--admin-paper);
}

.rail-nav a.active {
  background: var(--admin-lime);
  color: var(--admin-ink);
}

.me {
  margin-top: auto;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border-radius: 18px;
  background: rgb(255 255 255 / 0.06);
}

.avatar {
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--admin-lime);
  color: var(--admin-ink);
  font-weight: 900;
}

.who {
  flex: 1;
  min-width: 0;
}

.who b,
.who small {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.who small {
  font-size: 13px;
  color: var(--admin-muted);
}

.icon-btn {
  flex: none;
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: inherit;
  cursor: pointer;
}

.icon-btn:hover {
  background: rgb(127 127 127 / 0.15);
}

/* ---------- pane ---------- */
.admin-pane {
  width: 100%;
  max-width: 1200px;
  min-width: 0;
  padding: 18px 36px 72px;
}

.pane-crumbs {
  margin-bottom: 24px;
}

/* ---------- elemen khusus HP (tersembunyi di desktop) ---------- */
.admin-appbar,
.admin-dock {
  display: none;
}

@media (max-width: 900px) {
  .admin-layout {
    grid-template-columns: 1fr;
    grid-template-rows: auto 1fr;
  }

  .admin-rail,
  .pane-crumbs {
    display: none;
  }

  .admin-appbar {
    position: sticky;
    top: 0;
    z-index: 40;
    display: flex;
    align-items: center;
    gap: 4px;
    padding: calc(env(safe-area-inset-top, 0px) + 10px) 12px 10px 16px;
    background: var(--admin-paper);
    color: var(--admin-ink);
    border-bottom: 1px solid rgb(0 0 0 / 0.08);
  }

  .appbar-title {
    flex: 1;
    margin-left: 12px;
    font-weight: 800;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .admin-pane {
    padding: 16px 16px calc(env(safe-area-inset-bottom, 0px) + 110px);
  }

  .admin-dock {
    position: fixed;
    z-index: 45;
    left: 50%;
    bottom: calc(env(safe-area-inset-bottom, 0px) + 14px);
    translate: -50% 0;
    display: flex;
    gap: 4px;
    max-width: calc(100% - 24px);
    padding: 6px;
    border-radius: 999px;
    background: var(--admin-ink);
    box-shadow: 0 18px 40px -14px rgb(0 0 0 / 0.55);
  }

  .admin-dock a {
    display: flex;
    align-items: center;
    height: 48px;
    padding: 0 13px;
    border-radius: 999px;
    color: var(--admin-muted);
    font-weight: 800;
    font-size: 14px;
    text-decoration: none;
    white-space: nowrap;
    transition:
      background 0.45s var(--admin-ease),
      color 0.3s,
      padding 0.45s var(--admin-ease);
  }

  .dock-label {
    max-width: 0;
    overflow: hidden;
    opacity: 0;
    transition:
      max-width 0.45s var(--admin-ease),
      opacity 0.3s,
      margin 0.45s var(--admin-ease);
  }

  .admin-dock a.active {
    padding: 0 16px 0 14px;
    background: var(--admin-lime);
    color: var(--admin-ink);
  }

  .admin-dock a.active .dock-label {
    max-width: 90px;
    margin-left: 8px;
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .admin-dock a,
  .dock-label {
    transition: none;
  }
}
</style>
