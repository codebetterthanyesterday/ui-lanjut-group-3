<script setup>
import { onMounted, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppModal from '@/components/AppModal.vue'
import ThemeToggle from '@/components/ThemeToggle.vue'
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb.vue'
import { ADMIN_NAME } from '@/content/global'
import { useAuth } from '@/composables/useAuth'
import { useBreadcrumb, resetBreadcrumbLabel } from '@/composables/useBreadcrumb'
import { useMessages } from '@/composables/useMessages'
import { useToast } from '@/composables/useToast'
import { pageLeft } from '@/router/transition'
import AdminAvatar from '@/components/admin/AdminAvatar.vue'

const props = defineProps({ personal: Boolean })
const root = props.personal ? 'my-dashboard' : 'admin-dashboard'
const account = props.personal ? 'my-account' : 'admin-account'
const roleLabel = props.personal ? 'anggota' : 'admin'
const shortcut = props.personal
  ? { name: 'my-history', label: 'Riwayat', icon: 'history' }
  : { name: 'admin-pages', label: 'Tampilan situs', icon: 'layout' }

const route = useRoute()
const router = useRouter()
const { user, logout } = useAuth()
const { items: breadcrumb } = useBreadcrumb(props.personal ? 'Anggota' : 'Admin', root)
const { unreadCount, loadUnreadCount } = useMessages()

onMounted(() => {
  if (!props.personal) loadUnreadCount()
})

// label: teks di rail, short: teks pendek di dock HP
const tabs = props.personal
  ? [
      { name: 'my-dashboard', label: 'Ikhtisar', short: 'Ikhtisar', icon: 'chart' },
      { name: 'my-projects', label: 'Proyek', short: 'Proyek', icon: 'grid' },
      { name: 'my-profile', label: 'Profil saya', short: 'Profil', icon: 'user' },
      { name: 'my-preview', label: 'Pratinjau', short: 'Pratinjau', icon: 'layout' },
      { name: 'my-media', label: 'Media', short: 'Media', icon: 'image' },
    ]
  : [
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

// Label dinamis breadcrumb milik halaman sebelumnya tidak boleh terbawa.
watch(() => route.fullPath, resetBreadcrumbLabel)

const { toast } = useToast()

// Keluar lewat modal konfirmasi agar tidak terpencet tanpa sengaja.
const askLogout = ref(false)

async function handleLogout() {
  askLogout.value = false
  // Navigasi portal terlebih dahulu agar guard draf belum tersimpan tetap berlaku.
  if (props.personal && (await router.push({ name: 'home' }))) return
  await logout()
  toast('Kamu sudah keluar')
  router.replace({ name: 'login' })
}
</script>

<template>
  <div class="admin-layout">
    <!-- Desktop: rail kiri -->
    <aside class="admin-rail" :aria-label="`Menu ${roleLabel}`">
      <RouterLink :to="{ name: root }" class="brand">{{
        personal ? '3’s Anggota' : ADMIN_NAME
      }}</RouterLink>

      <nav class="rail-nav" :aria-label="`Navigasi ${roleLabel}`">
        <RouterLink
          v-for="tab in tabs"
          :key="tab.name"
          :to="{ name: tab.name }"
          :class="{ active: isActive(tab.name) }"
          :aria-current="isActive(tab.name) ? 'page' : undefined"
        >
          <AppIcon :name="tab.icon" />
          {{ tab.label }}
          <span
            v-if="tab.name === 'admin-messages' && unreadCount > 0"
            class="cnt"
            :aria-label="`${unreadCount} belum dibaca`"
          >
            {{ unreadCount }}
          </span>
        </RouterLink>
      </nav>

      <nav class="rail-nav secondary" aria-label="Tautan lain">
        <template v-if="personal">
          <RouterLink :to="{ name: 'my-history' }" :class="{ active: isActive('my-history') }">
            <AppIcon name="history" />
            Riwayat
          </RouterLink>
          <RouterLink v-if="user?.role === 'admin'" :to="{ name: 'admin-dashboard' }">
            <AppIcon name="layout" />
            Admin
          </RouterLink>
        </template>
        <template v-else>
          <RouterLink
            :to="{ name: 'admin-categories' }"
            :class="{ active: isActive('admin-categories') }"
          >
            <AppIcon name="tag" />
            Kategori
          </RouterLink>
          <RouterLink v-if="user?.member_id" to="/member">Portal saya</RouterLink>
        </template>
        <RouterLink :to="{ name: account }" :class="{ active: isActive(account) }">
          <AppIcon name="user" />
          Akun
        </RouterLink>
        <template v-if="!personal">
          <RouterLink :to="{ name: 'admin-trash' }" :class="{ active: isActive('admin-trash') }">
            <AppIcon name="trash" />
            Tempat sampah
          </RouterLink>
          <RouterLink :to="{ name: 'admin-pages' }" :class="{ active: isActive('admin-pages') }">
            <AppIcon name="layout" />
            Tampilan situs
          </RouterLink>
        </template>
        <RouterLink :to="{ name: 'home' }">
          <AppIcon name="globe" />
          Lihat situs
        </RouterLink>
        <ThemeToggle label />
      </nav>

      <div class="me">
        <AdminAvatar :user="user" :size="40" />
        <div class="who">
          <b>{{ user?.name ?? (personal ? 'Anggota' : 'Admin') }}</b>
          <small v-if="user?.email">{{ user.email }}</small>
        </div>
        <button
          type="button"
          class="icon-btn logout"
          aria-label="Keluar"
          title="Keluar"
          @click="askLogout = true"
        >
          <AppIcon name="logout" :size="19" />
        </button>
      </div>
    </aside>

    <!-- HP: app bar atas -->
    <header class="admin-appbar">
      <RouterLink :to="{ name: root }" class="brand" aria-label="Ikhtisar">
        {{ personal ? 'Anggota' : 'CMS' }}
      </RouterLink>
      <span class="appbar-title">{{ route.meta.title }}</span>
      <ThemeToggle />
      <RouterLink :to="{ name: shortcut.name }" class="icon-btn" :aria-label="shortcut.label">
        <AppIcon :name="shortcut.icon" />
      </RouterLink>
      <!-- Avatar admin (E10-08) menggantikan ikon Akun di app bar HP. -->
      <RouterLink :to="{ name: account }" class="icon-btn account-btn" aria-label="Akun">
        <AdminAvatar :user="user" :size="34" />
      </RouterLink>
      <button type="button" class="icon-btn logout" aria-label="Keluar" @click="askLogout = true">
        <AppIcon name="logout" />
      </button>
    </header>

    <main class="admin-pane" :class="{ portal: personal }">
      <AdminBreadcrumb :items="breadcrumb" class="pane-crumbs" />
      <RouterView v-slot="{ Component, route: page }">
        <Transition name="fade" mode="out-in" @after-leave="pageLeft">
          <component :is="Component" :key="page.path" />
        </Transition>
      </RouterView>
    </main>

    <!-- HP: dock bawah -->
    <nav class="admin-dock" :aria-label="`Navigasi ${roleLabel} (HP)`">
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
        <span v-if="tab.name === 'admin-messages' && unreadCount > 0" class="dock-bd">
          {{ unreadCount }}
        </span>
      </RouterLink>
    </nav>

    <AppModal :open="askLogout" title="Keluar dari dashboard?" @close="askLogout = false">
      <p class="sb2">Kamu perlu masuk lagi untuk mengelola portofolio.</p>
      <template #footer>
        <AppButton variant="ghost" @click="askLogout = false">Batal</AppButton>
        <AppButton icon="logout" class="confirm-logout" @click="handleLogout">Keluar</AppButton>
      </template>
    </AppModal>
  </div>
</template>

<style scoped>
/* Semua nilai visual diambil dari token desain (src/assets/tokens.css). */
.admin-layout {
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
  background: var(--color-rail-bg);
  color: var(--color-rail-ink);
}

.brand {
  font-weight: var(--weight-black);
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
  border-top: 1px solid var(--color-rail-line);
}

.rail-nav a {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 48px;
  padding: 0 14px;
  border-radius: var(--radius-lg);
  font-weight: 700;
  color: var(--color-rail-muted);
  text-decoration: none;
  transition:
    background var(--duration-fast),
    color var(--duration-fast);
}

.rail-nav a:hover {
  background: var(--color-rail-hover);
  color: var(--color-rail-ink);
}

.rail-nav a.active {
  background: var(--color-accent-lime);
  color: var(--color-on-accent);
}

.rail-nav a .cnt {
  margin-left: auto;
  font-size: 12.5px;
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  border-radius: 11px;
  background: var(--color-accent-sage);
  color: var(--color-on-accent);
  display: grid;
  place-items: center;
  font-variant-numeric: tabular-nums;
}

.me {
  margin-top: auto;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border-radius: 18px;
  background: var(--color-rail-hover);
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
  font-size: var(--text-xs);
  color: var(--color-rail-muted);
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

.account-btn {
  padding: 0;
  overflow: hidden;
}

.icon-btn:hover {
  background: var(--color-line-strong);
}

/* ---------- pane ---------- */
.admin-pane {
  width: 100%;
  max-width: 1200px;
  min-width: 0;
  padding: 18px 36px var(--space-8);
}

.pane-crumbs {
  margin-bottom: var(--space-5);
}

/* ---------- elemen khusus HP (tersembunyi di desktop) ---------- */
.admin-appbar,
.admin-dock {
  display: none;
}

@media (max-width: 900px) {
  .admin-layout {
    /* minmax(0, 1fr): judul app bar yang panjang terpotong, bukan melebarkan layar. */
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto 1fr;
  }

  .admin-rail,
  .pane-crumbs {
    display: none;
  }

  .admin-appbar {
    position: sticky;
    top: 0;
    z-index: var(--z-header);
    display: flex;
    align-items: center;
    gap: 4px;
    padding: calc(env(safe-area-inset-top, 0px) + 10px) 12px 10px 16px;
    background: var(--color-bg);
    color: var(--color-ink);
    border-bottom: 1px solid var(--color-line);
  }

  .appbar-title {
    flex: 1;
    min-width: 0;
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
    z-index: var(--z-dock);
    left: 50%;
    bottom: calc(env(safe-area-inset-bottom, 0px) + 14px);
    translate: -50% 0;
    display: flex;
    gap: 4px;
    max-width: calc(100% - 24px);
    padding: 6px;
    border-radius: var(--radius-pill);
    background: var(--color-rail-bg);
    box-shadow:
      var(--shadow-float),
      inset 0 0 0 1px var(--color-dock-edge);
  }

  .admin-dock a {
    position: relative;
    display: flex;
    align-items: center;
    height: 48px;
    padding: 0 13px;
    border-radius: var(--radius-pill);
    color: var(--color-dock-muted);
    font-weight: var(--weight-bold);
    font-size: 14px;
    text-decoration: none;
    white-space: nowrap;
    transition:
      background var(--duration-slow) var(--ease-out),
      color var(--duration-base),
      padding var(--duration-slow) var(--ease-out);
  }

  .dock-label {
    max-width: 0;
    overflow: hidden;
    opacity: 0;
    transition:
      max-width var(--duration-slow) var(--ease-out),
      opacity var(--duration-base),
      margin var(--duration-slow) var(--ease-out);
  }

  .admin-dock a.active {
    padding: 0 16px 0 14px;
    background: var(--color-accent-lime);
    color: var(--color-on-accent);
  }

  .admin-dock a.active .dock-label {
    max-width: 90px;
    margin-left: 8px;
    opacity: 1;
  }

  .admin-dock .dock-bd {
    position: absolute;
    top: 6px;
    right: 6px;
    min-width: 16px;
    height: 16px;
    padding: 0 4px;
    border-radius: 8px;
    background: var(--color-accent-sage);
    color: var(--color-on-accent);
    font-size: 10px;
    display: grid;
    place-items: center;
  }
}

@media (prefers-reduced-motion: reduce) {
  .admin-dock a,
  .dock-label {
    transition: none;
  }
}
</style>

<style scoped src="@/assets/dashboard-glass.css"></style>
