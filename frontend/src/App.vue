<script setup>
import { RouterView } from 'vue-router'
import AppToast from '@/components/AppToast.vue'
import ReasonBubble from '@/components/ReasonBubble.vue'
import PageWipe from '@/components/PageWipe.vue'
</script>

<template>
  <RouterView />
  <PageWipe />
  <AppToast />
  <ReasonBubble />
</template>
