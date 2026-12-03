<script setup>
import { RouterView } from 'vue-router'
import AppToast from '@/components/AppToast.vue'
import PageWipe from '@/components/PageWipe.vue'
</script>

<template>
  <RouterView />
  <PageWipe />
  <AppToast />
</template>
