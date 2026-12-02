<script setup>
import AppIcon from '@/components/AppIcon.vue'

defineProps({
  items: { type: Array, required: true },
})
</script>

<template>
  <nav class="crumbs" aria-label="Breadcrumb">
    <ol>
      <li v-for="(item, index) in items" :key="index">
        <RouterLink v-if="item.to && index < items.length - 1" :to="item.to">
          {{ item.label }}
        </RouterLink>
        <span v-else aria-current="page">{{ item.label }}</span>
        <AppIcon v-if="index < items.length - 1" name="chevR" :size="14" class="sep" />
      </li>
    </ol>
  </nav>
</template>

<style scoped>
.crumbs ol {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 14px;
  font-weight: 600;
}

.crumbs li {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.crumbs a {
  color: inherit;
  opacity: 0.65;
  text-decoration: none;
}

.crumbs a:hover {
  opacity: 1;
}

.crumbs [aria-current='page'] {
  font-weight: 700;
}

.sep {
  opacity: 0.5;
}
</style>
