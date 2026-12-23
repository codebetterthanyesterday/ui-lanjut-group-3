<script setup>
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import LogoMark from '@/components/LogoMark.vue'
import MemberAvatar from '@/components/MemberAvatar.vue'
import SiteMenu from '@/components/public/SiteMenu.vue'
import ThemeToggle from '@/components/ThemeToggle.vue'
import { useClock } from '@/composables/useClock'
import { useMessages } from '@/composables/useMessages'
import { useScrolled } from '@/composables/useScrolled'
import { useSiteNav } from '@/composables/useSiteNav'

const { global, header } = useSiteNav()
const { myMessageCount, repliedCount } = useMessages()

const props = defineProps({
  /** Judul halaman untuk app bar HP. */
  title: { type: String, default: '' },
  /** Anggota untuk dropdown Tim (dari API). */
  members: { type: Array, default: () => [] },
  /** Jumlah proyek untuk angka kecil di tautan Karya; null = sembunyikan. */
  projectCount: { type: Number, default: null },
})

const route = useRoute()
const { time } = useClock()
const { scrolled } = useScrolled()
const teamOpen = ref(false)
const menuOpen = ref(false)
watch(
  () => route.fullPath,
  () => (menuOpen.value = false),
)

/** Rute induk (meta.parent) -> tombol Kembali di HP. */
const parent = computed(() => route.meta.parent ?? null)

/** Tautan aktif juga untuk halaman turunannya (detail anggota -> Tim). */
function isActive(...names) {
  return names.includes(route.name)
}

const teamActive = computed(() => isActive('team', 'member-detail'))
const memberCount = computed(() => props.members.length || null)
</script>

<template>
  <header class="hdr" :class="{ scrolled }">
    <div class="wrap in">
      <RouterLink
        v-if="parent"
        :to="{ name: parent }"
        class="iconbtn solid m-only"
        aria-label="Kembali"
      >
        <AppIcon name="arrowL" />
      </RouterLink>

      <RouterLink :to="{ name: 'home' }" class="logo" :class="{ 'd-only': parent }">
        <LogoMark />
        <span class="d-only">{{ global.identity.name }}</span>
      </RouterLink>

      <div class="ttl m-only">{{ title }}</div>

      <nav class="navlinks" aria-label="Navigasi utama">
        <template v-for="item in header" :key="item.name">
          <div
            v-if="item.name === 'team'"
            class="dd"
            @mouseenter="teamOpen = true"
            @mouseleave="teamOpen = false"
          >
            <RouterLink
              :to="{ name: 'team' }"
              :class="{ active: teamActive }"
              aria-haspopup="true"
              :aria-expanded="teamOpen"
              @focus="teamOpen = true"
            >
              {{ item.label }}<sup v-if="memberCount">{{ memberCount }}</sup>
            </RouterLink>
            <Transition name="pop">
              <div v-if="teamOpen" class="dd-menu" @click="teamOpen = false">
                <RouterLink
                  v-for="m in members"
                  :key="m.slug"
                  :to="{ name: 'member-detail', params: { slug: m.slug } }"
                >
                  <MemberAvatar :member="m" />
                  <div>
                    <b>{{ m.name }}</b>
                    <small>{{ m.role }}</small>
                  </div>
                  <span
                    class="dot"
                    :class="{ off: !m.available }"
                    :title="m.available ? 'Menerima proyek' : 'Sedang sibuk'"
                  ></span>
                </RouterLink>
                <RouterLink :to="{ name: 'team' }" class="dd-all" @blur="teamOpen = false">
                  Lihat seluruh tim
                </RouterLink>
              </div>
            </Transition>
          </div>
          <RouterLink v-else :to="{ name: item.name }" :class="{ active: isActive(...item.match) }">
            {{ item.label
            }}<sup v-if="item.name === 'projects' && projectCount">{{ projectCount }}</sup>
          </RouterLink>
        </template>
        <RouterLink
          v-if="myMessageCount > 0 || route.name === 'messages'"
          :to="{ name: 'messages' }"
          :class="{ active: isActive('messages') }"
        >
          Pesan saya<sup v-if="myMessageCount">{{ myMessageCount }}</sup>
        </RouterLink>
      </nav>

      <span class="clock">{{ time }} WIB</span>
      <ThemeToggle />
      <RouterLink
        :to="{ name: 'messages' }"
        class="iconbtn msg-icon"
        aria-label="Pesan saya"
        title="Pesan saya"
      >
        <AppIcon name="inbox" />
        <span v-if="repliedCount" class="msg-dot" aria-hidden="true"></span>
      </RouterLink>
      <RouterLink
        :to="{ name: 'login' }"
        class="iconbtn d-only"
        :aria-label="global.nav.admin_label"
        title="Dashboard admin"
      >
        <AppIcon name="user" />
      </RouterLink>
      <button
        type="button"
        class="iconbtn m-only"
        aria-label="Menu"
        aria-haspopup="dialog"
        :aria-expanded="menuOpen"
        @click="menuOpen = true"
      >
        <AppIcon name="menu" />
      </button>
    </div>

    <SiteMenu
      :open="menuOpen"
      :items="header"
      :members="members"
      :project-count="projectCount"
      :message-count="myMessageCount"
      :admin-label="global.nav.admin_label"
      @close="menuOpen = false"
    />
  </header>
</template>

<style scoped>
.hdr {
  position: sticky;
  top: 0;
  z-index: var(--z-header);
  padding-top: env(safe-area-inset-top, 0px);
  transition:
    background var(--duration-base),
    backdrop-filter var(--duration-base);
}

.hdr.scrolled {
  background: color-mix(in srgb, var(--color-bg) 80%, transparent);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
}

.in {
  display: flex;
  align-items: center;
  gap: 20px;
  height: 72px;
}

.logo {
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: var(--weight-black);
  font-size: 21px;
  letter-spacing: -0.04em;
  text-decoration: none;
}

a {
  text-decoration: none;
}

.navlinks {
  display: flex;
  gap: 26px;
  margin-left: auto;
  align-items: center;
}

/* Garis bawah yang "menggambar" dari kiri saat hover, tetap tebal saat aktif */
.navlinks > a,
.navlinks > .dd > a {
  position: relative;
  font-weight: var(--weight-semibold);
  font-size: var(--text-base);
  padding: 6px 0;
  display: flex;
  align-items: center;
  gap: 3px;
}

.navlinks > a::after,
.navlinks > .dd > a::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  background: currentColor;
  transform: scaleX(0);
  transform-origin: right;
  transition: transform 0.4s var(--ease-out);
}

.navlinks > a:hover::after,
.navlinks > .dd > a:hover::after {
  transform: scaleX(1);
  transform-origin: left;
}

.navlinks .active::after {
  transform: scaleX(1) !important;
  height: 3px;
  background: var(--color-ink);
}

.navlinks sup {
  font-size: 11px;
  font-weight: 700;
  color: var(--color-muted);
  margin-left: 1px;
  align-self: flex-start;
}

.clock {
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
  color: var(--color-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* ---------- dropdown Tim ---------- */
.dd {
  position: relative;
}

.dd-menu {
  position: absolute;
  top: calc(100% + 14px);
  left: -24px;
  width: 340px;
  padding: 10px;
  border-radius: var(--radius-2xl);
  background: var(--color-surface);
  border: 1px solid var(--color-line);
  box-shadow: var(--shadow-pop);
}

/* Jembatan tak terlihat agar menu tidak tertutup saat kursor turun */
.dd-menu::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: -18px;
  height: 18px;
}

.dd-menu a {
  display: grid;
  grid-template-columns: 44px 1fr auto;
  gap: 12px;
  align-items: center;
  padding: 8px;
  border-radius: var(--radius-lg);
  transition: background var(--duration-fast);
}

.dd-menu a:hover {
  background: var(--color-surface-2);
}

.dd-menu .av {
  width: 44px;
  height: 44px;
  border-radius: var(--radius-md);
}

.dd-menu b {
  font-weight: 700;
  font-size: var(--text-base);
  display: block;
  line-height: 1.2;
}

.dd-menu small {
  color: var(--color-muted);
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
}

.dd-menu .dd-all {
  display: flex;
  justify-content: center;
  font-weight: 700;
  font-size: var(--text-sm);
  margin-top: 4px;
  background: var(--color-accent-lime);
  color: var(--color-on-accent);
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-status-on);
  flex: none;
  display: inline-block;
}

.dot.off {
  background: var(--color-status-off);
}

.msg-icon {
  position: relative;
}

.msg-dot {
  position: absolute;
  top: 7px;
  right: 7px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-accent-lime);
  box-shadow: 0 0 0 2px var(--color-bg);
}

.pop-enter-active,
.pop-leave-active {
  transition:
    opacity var(--duration-fast),
    transform var(--duration-base) var(--ease-out);
}

.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

/* ---------- HP: app bar ---------- */
.m-only {
  display: none;
}

@media (max-width: 900px) {
  .navlinks,
  .clock,
  .d-only {
    display: none !important;
  }

  .m-only {
    display: flex;
  }

  .in {
    height: 60px;
    gap: 6px;
  }

  /* block, bukan flex: elipsis judul panjang hanya jalan di kotak blok. */
  .ttl {
    display: block;
    flex: 1;
    min-width: 0;
    font-weight: var(--weight-bold);
    font-size: 18px;
    letter-spacing: -0.02em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    padding-left: 4px;
  }

  .iconbtn.m-only {
    display: grid;
  }

  .iconbtn {
    width: 44px;
    height: 44px;
  }

  .logo {
    min-width: 44px;
    min-height: 44px;
    margin-right: -10px;
  }
}

/* HP mendatar: layar hanya setinggi ±390px, jadi bilahnya ikut bergulir. */
@media (max-width: 900px) and (max-height: 480px) {
  .hdr {
    position: relative;
  }
}
</style>
