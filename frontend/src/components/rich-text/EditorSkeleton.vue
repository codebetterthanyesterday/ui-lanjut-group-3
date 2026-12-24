<script setup>
import SkeletonBlock from '@/components/SkeletonBlock.vue'

// Menerima semua prop editor sebagai atribut; hanya id yang berguna di sini.
defineOptions({ inheritAttrs: false })
</script>

<template>
  <div :id="$attrs.id" role="status" aria-busy="true">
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
