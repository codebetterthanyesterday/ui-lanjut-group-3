<script setup>
import SkeletonBlock from '@/components/SkeletonBlock.vue'
</script>

<template>
  <div role="status">
    <span class="sr-only">Memuat editor…</span>
    <SkeletonBlock class="box" />
  </div>
</template>

<style scoped>
.box {
  height: 240px;
  border-radius: var(--radius-md);
}
</style>
