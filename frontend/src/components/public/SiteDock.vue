<script setup>
import { RouterLink, useRoute } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'

const route = useRoute()

// match = rute yang membuat tab ini aktif (termasuk halaman turunannya)
const tabs = [
  { name: 'home', label: 'Beranda', icon: 'home', match: ['home', 'about', 'not-found'] },
  { name: 'team', label: 'Tim', icon: 'users', match: ['team', 'member-detail'] },
  { name: 'projects', label: 'Karya', icon: 'grid', match: ['projects', 'project-detail'] },
  { name: 'contact', label: 'Kontak', icon: 'send', match: ['contact'] },
]

const isActive = (tab) => tab.match.includes(route.name)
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

  .dock a:active {
    transform: scale(0.92);
  }
}
</style>
