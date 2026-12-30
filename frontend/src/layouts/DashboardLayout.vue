<script setup>
/**
 * Kerangka bersama panel Admin dan Anggota (Modul 2).
 * Desktop: rail kiri yang bisa diciutkan, grup menu buka-tutup, dan menu akun.
 * HP: app bar ringkas, dock lima menu, sisanya di lembar "Lainnya".
 */
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppModal from '@/components/AppModal.vue'
import LogoMark from '@/components/LogoMark.vue'
import ActionMenu from '@/components/admin/ActionMenu.vue'
import AdminAvatar from '@/components/admin/AdminAvatar.vue'
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb.vue'
import ThemePicker from '@/components/admin/ThemePicker.vue'
import PresentationToggle from '@/components/presentation/PresentationToggle.vue'
import { useAuth } from '@/composables/useAuth'
import { useBreadcrumb, resetBreadcrumbLabel } from '@/composables/useBreadcrumb'
import { useFormState } from '@/composables/useFormState'
import { useMessages } from '@/composables/useMessages'
import { useToast } from '@/composables/useToast'
import { pageLeft } from '@/router/transition'
import '@/assets/panel.css'

const props = defineProps({ personal: Boolean })
const root = props.personal ? 'my-dashboard' : 'admin-dashboard'
const account = props.personal ? 'my-account' : 'admin-account'
const roleLabel = props.personal ? 'anggota' : 'admin'

const route = useRoute()
const router = useRouter()
const { user, logout } = useAuth()
const { items: breadcrumb } = useBreadcrumb(props.personal ? 'Anggota' : 'Admin', root)
const { unreadCount, loadUnreadCount } = useMessages()

onMounted(() => {
  if (!props.personal) loadUnreadCount()
})

// ---- Menu ----
// top: selalu terlihat; group: bisa dibuka-tutup; dock: lima tempat di HP (yang kelima "Lainnya").
const menu = props.personal
  ? {
      top: [{ name: 'my-dashboard', label: 'Ikhtisar', icon: 'chart' }],
      groupLabel: 'Portofolio',
      group: [
        { name: 'my-profile', label: 'Profil saya', short: 'Profil', icon: 'user' },
        { name: 'my-projects', label: 'Proyek saya', short: 'Proyek', icon: 'grid' },
        { name: 'my-media', label: 'Media', icon: 'image' },
        { name: 'my-preview', label: 'Pratinjau', icon: 'eye' },
        { name: 'my-history', label: 'Riwayat', icon: 'history' },
      ],
      dock: ['my-dashboard', 'my-projects', 'my-profile', 'my-media'],
    }
  : {
      top: [
        { name: 'admin-dashboard', label: 'Ikhtisar', icon: 'chart' },
        { name: 'admin-messages', label: 'Pesan', icon: 'inbox' },
      ],
      groupLabel: 'Konten',
      group: [
        { name: 'admin-projects', label: 'Proyek', icon: 'grid' },
        { name: 'admin-categories', label: 'Kategori', icon: 'tag' },
        { name: 'admin-members', label: 'Anggota', icon: 'users' },
        { name: 'admin-media', label: 'Media', icon: 'image' },
        { name: 'admin-pages', label: 'Tampilan situs', icon: 'layout' },
      ],
      dock: ['admin-dashboard', 'admin-projects', 'admin-members', 'admin-messages'],
    }
const items = [...menu.top, ...menu.group]
const dockItems = menu.dock.map((name) => items.find((item) => item.name === name))
const moreItems = items.filter((item) => !menu.dock.includes(item.name))

const accountLinks = computed(() =>
  [
    { to: { name: account }, label: 'Akun & keamanan', icon: 'user' },
    !props.personal && { to: { name: 'admin-settings' }, label: 'Pengaturan', icon: 'sliders' },
    !props.personal && { to: { name: 'admin-trash' }, label: 'Tempat sampah', icon: 'trash' },
    !props.personal &&
      user.value?.member_id && { to: '/member', label: 'Portal saya', icon: 'users' },
    props.personal &&
      user.value?.role === 'admin' && {
        to: { name: 'admin-dashboard' },
        label: 'Panel admin',
        icon: 'layout',
      },
    { to: { name: 'home' }, label: 'Lihat situs', icon: 'globe' },
  ].filter(Boolean),
)

/** Menu aktif juga untuk halaman turunannya (editor proyek -> Proyek). */
const activeName = computed(() =>
  items.some((item) => item.name === route.name) ? route.name : route.meta.parent,
)
const inGroup = computed(() => menu.group.some((item) => item.name === activeName.value))
const inMore = computed(
  () => !menu.dock.includes(activeName.value) || !items.some((i) => i.name === activeName.value),
)

// ---- Rail ciut & grup buka-tutup (pilihan diingat di perangkat ini) ----
const RAIL_KEY = 'portofolio.panel.rail'
function readRail() {
  try {
    return localStorage.getItem(RAIL_KEY) === 'mini'
  } catch {
    return false
  }
}
const mini = ref(readRail())
function toggleRail() {
  mini.value = !mini.value
  try {
    localStorage.setItem(RAIL_KEY, mini.value ? 'mini' : 'full')
  } catch {
    // Penyimpanan diblokir: pilihan hanya berlaku sampai halaman dimuat ulang.
  }
}
const groupOpen = ref(true)
const groupShown = computed(() => groupOpen.value || mini.value)

const moreOpen = ref(false)

// Label breadcrumb milik halaman sebelumnya dan lembar "Lainnya" tidak boleh terbawa.
watch(
  () => route.fullPath,
  () => {
    resetBreadcrumbLabel()
    moreOpen.value = false
    if (inGroup.value) groupOpen.value = true
  },
)

// ---- Keluar lewat dialog konfirmasi agar tidak terpencet tanpa sengaja ----
const { toast } = useToast()
const askLogout = ref(false)
const { submitting: leaving, run } = useFormState()

function openLogout() {
  moreOpen.value = false
  askLogout.value = true
}

const handleLogout = () => run('logout', endSession)

async function endSession() {
  if (props.personal) {
    // Navigasi portal terlebih dahulu agar guard draf belum tersimpan tetap berlaku.
    askLogout.value = false
    if (await router.push({ name: 'home' })) return
  }
  await logout()
  askLogout.value = false
  toast('Kamu sudah keluar')
  router.replace({ name: 'login' })
}
</script>

<template>
  <div class="admin-layout" :class="{ mini }">
    <!-- Desktop: rail kiri -->
    <aside class="admin-rail" :aria-label="`Menu ${roleLabel}`">
      <div class="rail-head">
        <RouterLink v-if="!mini" :to="{ name: root }" class="brand">
          <LogoMark />
          <span
            >3’s Studio <small>{{ personal ? 'Anggota' : 'Admin' }}</small></span
          >
        </RouterLink>
        <button
          type="button"
          class="iconbtn"
          :aria-label="mini ? 'Lebarkan menu' : 'Ciutkan menu'"
          :title="mini ? 'Lebarkan menu' : 'Ciutkan menu'"
          :aria-expanded="!mini"
          @click="toggleRail"
        >
          <AppIcon name="panel" />
        </button>
      </div>

      <nav class="rail-nav" :aria-label="`Navigasi ${roleLabel}`">
        <RouterLink
          v-for="item in menu.top"
          :key="item.name"
          :to="{ name: item.name }"
          :class="{ active: activeName === item.name }"
          :aria-current="activeName === item.name ? 'page' : undefined"
          :title="mini ? item.label : undefined"
        >
          <AppIcon :name="item.icon" />
          <span class="rail-label">{{ item.label }}</span>
          <span
            v-if="item.name === 'admin-messages' && unreadCount > 0"
            class="cnt"
            :aria-label="`${unreadCount} belum dibaca`"
          >
            {{ unreadCount }}
          </span>
        </RouterLink>

        <button
          v-if="!mini"
          type="button"
          class="rail-group"
          :aria-expanded="groupOpen"
          aria-controls="rail-group"
          @click="groupOpen = !groupOpen"
        >
          <AppIcon name="folder" />
          {{ menu.groupLabel }}
          <AppIcon name="chevD" :size="16" class="chev" />
        </button>
        <div id="rail-group" class="rail-fold" :class="{ open: groupShown }">
          <div>
            <RouterLink
              v-for="item in menu.group"
              :key="item.name"
              :to="{ name: item.name }"
              :class="{ active: activeName === item.name }"
              :aria-current="activeName === item.name ? 'page' : undefined"
              :title="mini ? item.label : undefined"
            >
              <AppIcon :name="item.icon" />
              <span class="rail-label">{{ item.label }}</span>
            </RouterLink>
          </div>
        </div>
      </nav>

      <PresentationToggle :wide="!mini" />
      <div class="me">
        <ActionMenu label="Menu akun" align="start" trigger-class="me-button">
          <template #trigger>
            <AdminAvatar :user="user" :size="36" />
            <span class="who">
              <b>{{ user?.name ?? (personal ? 'Anggota' : 'Admin') }}</b>
              <small v-if="user?.email">{{ user.email }}</small>
            </span>
            <AppIcon name="chevUD" :size="16" class="who-chev" />
          </template>
          <RouterLink v-for="link in accountLinks" :key="link.label" :to="link.to">
            <AppIcon :name="link.icon" />{{ link.label }}
          </RouterLink>
          <hr />
          <ThemePicker />
          <hr />
          <button type="button" class="logout" @click="openLogout">
            <AppIcon name="logout" />Keluar
          </button>
        </ActionMenu>
      </div>
    </aside>

    <!-- HP: app bar atas -->
    <header class="admin-appbar">
      <RouterLink :to="{ name: root }" class="brand">
        <LogoMark />
        <span
          >3’s Studio <small>{{ personal ? 'Anggota' : 'Admin' }}</small></span
        >
      </RouterLink>
      <PresentationToggle class="bar-toggle" />
      <RouterLink :to="{ name: account }" class="account-btn" aria-label="Akun">
        <AdminAvatar :user="user" :size="36" />
      </RouterLink>
    </header>

    <main class="admin-pane" :class="{ portal: personal }">
      <AdminBreadcrumb v-if="route.meta.parent" :items="breadcrumb" class="pane-crumbs" />
      <RouterView v-slot="{ Component, route: page }">
        <Transition name="fade" mode="out-in" @after-leave="pageLeft">
          <component :is="Component" :key="page.meta.viewKey ?? page.path" />
        </Transition>
      </RouterView>
    </main>

    <!-- HP: dock bawah -->
    <nav class="admin-dock" :aria-label="`Navigasi ${roleLabel} (HP)`">
      <RouterLink
        v-for="item in dockItems"
        :key="item.name"
        :to="{ name: item.name }"
        :class="{ active: activeName === item.name }"
        :aria-label="item.label"
        :aria-current="activeName === item.name ? 'page' : undefined"
      >
        <AppIcon :name="item.icon" :size="21" />
        <span class="dock-label">{{ item.short ?? item.label }}</span>
        <span v-if="item.name === 'admin-messages' && unreadCount > 0" class="dock-bd">
          {{ unreadCount }}
        </span>
      </RouterLink>
      <button
        type="button"
        :class="{ active: inMore }"
        aria-haspopup="dialog"
        :aria-expanded="moreOpen"
        @click="moreOpen = true"
      >
        <AppIcon name="dots" :size="21" :stroke-width="3" />
        <span class="dock-label">Lainnya</span>
      </button>
    </nav>

    <AppModal :open="moreOpen" title="Lainnya" @close="moreOpen = false">
      <nav class="more-list" aria-label="Tautan lain">
        <RouterLink v-for="item in moreItems" :key="item.name" :to="{ name: item.name }">
          <AppIcon :name="item.icon" />{{ item.label }}
        </RouterLink>
        <hr />
        <RouterLink v-for="link in accountLinks" :key="link.label" :to="link.to">
          <AppIcon :name="link.icon" />{{ link.label }}
        </RouterLink>
        <ThemePicker />
        <button type="button" class="logout" @click="openLogout">
          <AppIcon name="logout" />Keluar
        </button>
      </nav>
      <template #footer><span></span></template>
    </AppModal>

    <AppModal
      :open="askLogout"
      title="Keluar dari dashboard?"
      :busy="leaving"
      @close="askLogout = false"
    >
      <p class="sb2">Kamu perlu masuk lagi untuk mengelola portofolio.</p>
      <template #footer>
        <AppButton variant="ghost" :disabled="leaving" @click="askLogout = false">Batal</AppButton>
        <AppButton icon="logout" class="confirm-logout" :loading="leaving" @click="handleLogout"
          >Keluar</AppButton
        >
      </template>
    </AppModal>
  </div>
</template>

<style scoped>
.admin-layout {
  display: grid;
  grid-template-columns: 264px minmax(0, 1fr);
  min-height: 100vh;
  min-height: 100dvh;
  transition: grid-template-columns 0.35s var(--ease-out);
}

.admin-layout.mini {
  grid-template-columns: 92px minmax(0, 1fr);
}

/* ---------- rail (desktop) ---------- */
.admin-rail {
  position: sticky;
  top: 12px;
  height: calc(100dvh - 24px);
  margin: 12px 0 12px 12px;
  padding: 14px 12px 12px;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--glass-edge);
  border-radius: var(--radius-2xl);
  background: var(--glass-surface);
  -webkit-backdrop-filter: var(--glass-filter);
  backdrop-filter: var(--glass-filter);
}

.rail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 44px;
  margin-bottom: 10px;
  padding-left: 12px;
}

.mini .rail-head {
  justify-content: center;
  padding: 0;
}

.rail-head .iconbtn {
  color: var(--color-muted);
}

.brand {
  --logo-size: 28px;
  display: flex;
  align-items: center;
  gap: 9px;
  overflow: hidden;
  font-size: 17px;
  font-weight: var(--weight-bold);
  letter-spacing: -0.02em;
  text-decoration: none;
  white-space: nowrap;
}

.brand small {
  margin-left: 3px;
  color: var(--color-muted);
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
  letter-spacing: 0;
}

.rail-nav {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  scrollbar-width: none;
}

.rail-nav a,
.rail-group {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  height: 42px;
  margin-bottom: 2px;
  padding: 0 12px;
  border: 0;
  border-radius: var(--radius-md);
  background: none;
  color: var(--color-muted);
  font-weight: var(--weight-semibold);
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background var(--duration-fast),
    color var(--duration-fast);
}

:is(.rail-nav a, .rail-group):focus-visible {
  outline-offset: -2px;
  border-radius: var(--radius-md);
}

.rail-nav a:hover,
.rail-group:hover {
  background: var(--panel-hover);
  color: var(--color-ink);
}

.rail-nav a.active {
  background: var(--color-accent-lime);
  color: var(--color-on-accent);
}

.rail-group .chev {
  margin-left: auto;
  transition: rotate var(--duration-base) var(--ease-out);
}

.rail-group[aria-expanded='false'] .chev {
  rotate: -90deg;
}

.rail-fold {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.32s var(--ease-out);
}

.rail-fold.open {
  grid-template-rows: 1fr;
}

.rail-fold > div {
  overflow: hidden;
  visibility: hidden;
  transition: visibility 0.32s;
}

.rail-fold.open > div {
  visibility: visible;
}

.rail-fold a {
  padding-left: 24px;
}

.cnt {
  margin-left: auto;
  color: var(--color-ink);
  font-size: var(--text-xs);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.active .cnt {
  color: inherit;
}

.mini :is(.rail-label, .who, .who-chev) {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}

.mini .rail-nav a {
  justify-content: center;
  padding: 0;
}

.mini .cnt {
  position: absolute;
  top: 3px;
  right: 12px;
  font-size: 11px;
}

.me {
  padding-top: 8px;
}

.me :deep(.me-button) {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px;
  border: 0;
  border-radius: var(--radius-lg);
  background: none;
  text-align: left;
  cursor: pointer;
  transition: background var(--duration-fast);
}

.me :deep(.me-button:is(:hover, [aria-expanded='true'])) {
  background: var(--panel-hover);
}

.mini .me :deep(.me-button) {
  justify-content: center;
}

.who {
  flex: 1;
  min-width: 0;
  line-height: 1.3;
}

.who :is(b, small) {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.who small,
.who-chev {
  color: var(--color-muted);
  font-size: var(--text-xs);
}

/* ---------- isi ---------- */
.admin-pane {
  width: 100%;
  max-width: 1200px;
  min-width: 0;
  margin-inline: auto;
  padding: 30px 40px var(--space-8);
}

.pane-crumbs {
  margin-bottom: var(--space-3);
  color: var(--color-muted);
}

/* ---------- elemen khusus HP (tersembunyi di desktop) ---------- */
.admin-appbar,
.admin-dock {
  display: none;
}

@media (max-width: 1120px) {
  .admin-pane {
    padding-inline: 28px;
  }
}

@media (max-width: 860px) {
  .admin-layout,
  .admin-layout.mini {
    display: block;
  }

  .admin-rail,
  .pane-crumbs {
    display: none;
  }

  .admin-appbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: calc(env(safe-area-inset-top, 0px) + 10px) max(16px, env(safe-area-inset-right, 0px)) 0
      max(18px, env(safe-area-inset-left, 0px));
  }

  .account-btn {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
  }

  .admin-pane {
    padding: 14px max(16px, env(safe-area-inset-right, 0px))
      calc(env(safe-area-inset-bottom, 0px) + 120px) max(16px, env(safe-area-inset-left, 0px));
  }

  .admin-dock {
    position: fixed;
    z-index: var(--z-dock);
    inset: auto 12px calc(12px + env(safe-area-inset-bottom, 0px));
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    max-width: 460px;
    margin-inline: auto;
    padding: 6px;
    border: 1px solid var(--glass-edge);
    border-radius: var(--radius-2xl);
    background: var(--glass-pop);
    box-shadow: var(--glass-shadow);
    -webkit-backdrop-filter: var(--glass-filter);
    backdrop-filter: var(--glass-filter);
  }

  /* Editor memakai tempat ini untuk tombol simpannya. */
  .admin-layout:has(.editor-bar) .admin-dock {
    display: none;
  }

  .admin-dock > * {
    position: relative;
    display: grid;
    justify-items: center;
    align-content: center;
    gap: 3px;
    min-width: 0;
    height: 52px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-lg);
    background: none;
    color: var(--color-muted);
    font-size: 12.5px;
    font-weight: var(--weight-semibold);
    line-height: 1.2;
    text-decoration: none;
    cursor: pointer;
  }

  .admin-dock .active {
    background: var(--color-accent-lime);
    color: var(--color-on-accent);
  }

  .dock-bd {
    position: absolute;
    top: 4px;
    left: calc(50% + 7px);
    min-width: 17px;
    border-radius: 9px;
    background: var(--color-ink);
    color: var(--color-bg);
    font-size: 11px;
    line-height: 17px;
    text-align: center;
  }
}

/* HP mendatar: ikon dan label sebaris supaya dock tidak memakan tinggi layar. */
@media (max-width: 860px) and (max-height: 480px) {
  .admin-dock {
    bottom: calc(6px + env(safe-area-inset-bottom, 0px));
    max-width: 620px;
    padding: 4px;
  }

  .admin-dock > * {
    grid-auto-flow: column;
    justify-content: center;
    align-items: center;
    gap: 6px;
    height: 44px;
  }

  .dock-bd {
    position: static;
    padding-inline: 4px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .admin-layout,
  .rail-fold,
  .rail-fold > div {
    transition: none;
  }
}

@media (prefers-reduced-transparency: reduce) {
  .admin-rail,
  .admin-dock {
    background: var(--panel-field);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
}
</style>
