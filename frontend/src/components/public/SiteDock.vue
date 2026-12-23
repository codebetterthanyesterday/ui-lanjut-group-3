<script setup>
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import { useMessages } from '@/composables/useMessages'
import { useSiteNav } from '@/composables/useSiteNav'

const route = useRoute()

// Label, urutan, dan tab yang tampil dari CMS. match = rute yang membuat tab aktif.
const { dock: baseTabs } = useSiteNav()
const { myMessageCount, repliedCount } = useMessages()

const tabs = computed(() => {
  if (myMessageCount.value > 0 || route.name === 'messages') {
    return [
      ...baseTabs.value,
      { name: 'messages', label: 'Pesan', icon: 'inbox', match: ['messages'] },
    ]
  }
  return baseTabs.value
})

// Tab milik rute itu sendiri menang atas tab induk: di /about hanya Tentang yang menyala.
// Beranda baru mewakili Tentang bila pengelola menyembunyikan Tentang dari dock.
const isActive = (tab) =>
  tab.name === route.name ||
  (tab.match.includes(route.name) && !tabs.value.some((t) => t.name === route.name))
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
      <span v-if="tab.name === 'messages' && repliedCount" class="bd">{{ repliedCount }}</span>
    </RouterLink>
  </nav>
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

  .dock a {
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
    transition:
      background var(--duration-slow) var(--ease-out),
      color var(--duration-base),
      padding var(--duration-slow) var(--ease-out);
  }

  /* Label hanya muncul di tab aktif: pil melebar dengan animasi */
  .dock a .lb {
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

  .dock a.active {
    background: var(--color-accent-lime);
    color: var(--color-on-accent);
    padding: 0 16px 0 14px;
  }

  .dock a.active .lb {
    max-width: 90px;
    opacity: 1;
    margin-left: 8px;
  }

  .dock a:not(.active) {
    min-width: 47px;
  }

  .dock a:active {
    transform: scale(0.92);
  }

  .dock .bd {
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

/* HP sempit: enam tab (saat ada tiket Pesan) tetap muat dengan merapatkan jarak. */
@media (max-width: 400px) {
  .dock {
    gap: 0;
  }

  .dock a:not(.active) {
    width: 47px;
    min-width: 40px;
    justify-content: center;
    padding-inline: 0;
  }

  .dock a.active {
    padding: 0 12px 0 11px;
  }

  .dock a.active .lb {
    margin-left: 6px;
  }
}

@media (max-width: 340px) {
  .dock {
    padding: 5px;
  }

  .dock a.active {
    padding: 0 10px 0 9px;
  }

  /* Enam tab dengan label terpanjang (Tentang): tab lain menyempit, tidak keluar dari dock. */
  .dock a:not(.active) {
    min-width: 0;
    flex: 0 1 44px;
  }
}

/* HP mendatar: dock lebih tipis agar isi halaman tetap terlihat. */
@media (max-width: 900px) and (max-height: 480px) {
  .dock {
    bottom: calc(env(safe-area-inset-bottom, 0px) + 6px);
    padding: 4px;
  }

  .dock a {
    height: 44px;
  }
}
</style>
