<script setup>
import { RouterLink } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import { useBreadcrumb } from '@/composables/useBreadcrumb'

// Remah roti halaman publik, disusun otomatis dari meta.parent + meta.title rute (Modul 1).
const { items } = useBreadcrumb('Beranda', 'home')
</script>

<template>
  <nav class="crumbs" aria-label="Breadcrumb">
    <template v-for="(item, i) in items" :key="i">
      <RouterLink v-if="item.to && i < items.length - 1" :to="item.to">{{ item.label }}</RouterLink>
      <b v-else aria-current="page">{{ item.label }}</b>
      <AppIcon v-if="i < items.length - 1" name="chevR" :size="14" />
    </template>
  </nav>
</template>

<style scoped>
.crumbs {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
  color: var(--color-muted);
  padding-top: 18px;
}

a {
  text-decoration: none;
}

a:hover {
  color: var(--color-ink);
}

b {
  color: var(--color-ink);
  font-weight: 700;
}

/* Di HP posisi halaman sudah ditunjukkan app bar + tombol Kembali */
@media (max-width: 900px) {
  .crumbs {
    display: none;
  }
}
</style>
