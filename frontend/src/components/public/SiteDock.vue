<script setup>
/**
 * Satu-satunya navigasi HP: tab dari CMS (Dock HP) ditambah "Lainnya" untuk tautan yang belum
 * punya tempat di dock. Pesan saya dan tema tetap di header, jadi tidak diulang di sini.
 * Props: members (daftar cepat di lembar Lainnya).
 */
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import SiteMore from '@/components/public/SiteMore.vue'
import { useSiteNav } from '@/composables/useSiteNav'

defineProps({
  members: { type: Array, default: () => [] },
})

const route = useRoute()

// Label, urutan, dan tab yang tampil dari CMS. match = rute yang membuat tab aktif.
const { global, header, dock: tabs } = useSiteNav()

/** Tautan menu header yang tidak ada di dock, mis. Tentang. */
const moreItems = computed(() =>
  header.value.filter((item) => !tabs.value.some((tab) => tab.name === item.name)),
)
const inMore = computed(() => moreItems.value.some((item) => item.match.includes(route.name)))
const isActive = (tab) => !inMore.value && tab.match.includes(route.name)

const moreOpen = ref(false)
watch(
  () => route.fullPath,
  () => (moreOpen.value = false),
)
</script>

<template>
  <nav class="dock" aria-label="Navigasi bawah">
    <RouterLink
      v-for="tab in tabs"
      :key="tab.name"
      :to="{ name: tab.name }"
      :class="{ active: isActive(tab) }"
      :aria-label="tab.label"
      :aria-current="isActive(tab) ? 'page' : undefined"
    >
      <AppIcon :name="tab.icon" :size="21" />
      <span class="lb">{{ tab.label }}</span>
    </RouterLink>
    <button
      type="button"
      :class="{ active: inMore }"
      aria-label="Lainnya"
      aria-haspopup="dialog"
      :aria-expanded="moreOpen"
      @click="moreOpen = true"
    >
      <AppIcon name="dots" :size="21" :stroke-width="3" />
      <span class="lb">Lainnya</span>
    </button>
  </nav>

  <SiteMore
    :open="moreOpen"
    :items="moreItems"
    :members="members"
    :admin-label="global.nav.admin_label"
    @close="moreOpen = false"
  />
</template>

<style scoped>
.dock {
  display: none;
}

@media (max-width: 900px) {
  .dock {
    display: flex;
    position: fixed;
    z-index: var(--z-dock);
    left: 50%;
    translate: -50% 0;
    bottom: calc(env(safe-area-inset-bottom, 0px) + 14px);
    gap: 4px;
    padding: 6px;
    border-radius: var(--radius-pill);
    background: var(--color-rail-bg);
    box-shadow:
      var(--shadow-float),
      inset 0 0 0 1px var(--color-dock-edge);
    max-width: calc(100% - 24px);
  }

  .dock :is(a, button) {
    position: relative;
    display: flex;
    align-items: center;
    height: 48px;
    padding: 0 13px;
    border-radius: var(--radius-pill);
    color: var(--color-dock-muted);
    font-weight: var(--weight-bold);
    font-size: var(--text-sm);
    white-space: nowrap;
    text-decoration: none;
    border: 0;
    background: none;
    cursor: pointer;
    transition:
      background var(--duration-slow) var(--ease-out),
      color var(--duration-base),
      padding var(--duration-slow) var(--ease-out);
  }

  /* Label hanya muncul di tab aktif: pil melebar dengan animasi */
  .dock .lb {
    display: inline-block;
    max-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    opacity: 0;
    transition:
      max-width var(--duration-slow) var(--ease-out),
      opacity var(--duration-base),
      margin var(--duration-slow) var(--ease-out);
  }

  .dock .active {
    background: var(--color-accent-lime);
    color: var(--color-on-accent);
    padding: 0 16px 0 14px;
  }

  .dock .active .lb {
    max-width: 90px;
    opacity: 1;
    margin-left: 8px;
  }

  .dock :is(a, button):not(.active) {
    min-width: 47px;
  }

  .dock :is(a, button):active {
    transform: scale(0.92);
  }
}

/* HP terkecil: jarak dirapatkan agar tab berlabel terpanjang tetap di dalam dock. */
@media (max-width: 340px) {
  .dock {
    gap: 2px;
  }

  .dock :is(a, button):not(.active) {
    min-width: 44px;
    padding-inline: 11px;
  }

  .dock .active {
    padding: 0 12px 0 11px;
  }

  .dock .active .lb {
    margin-left: 6px;
  }
}

/* HP mendatar: dock lebih tipis agar isi halaman tetap terlihat. */
@media (max-width: 900px) and (max-height: 480px) {
  .dock {
    bottom: calc(env(safe-area-inset-bottom, 0px) + 6px);
    padding: 4px;
  }

  .dock :is(a, button) {
    height: 44px;
  }
}
</style>
