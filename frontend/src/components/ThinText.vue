<script setup>
// Teks dari CMS dengan penanda _kata_ untuk huruf tipis ala prototype.
// Dirender sebagai teks biasa (bukan v-html), jadi aman dari HTML sisipan.
import { computed } from 'vue'
import { parseThin } from '@/content/thin'

const props = defineProps({
  text: { type: String, default: '' },
})

const parts = computed(() => parseThin(props.text))
</script>

<template>
  <template v-for="(part, i) in parts" :key="i"
    ><span v-if="part.thin" class="thin">{{ part.value }}</span
    ><template v-else>{{ part.value }}</template></template
  >
</template>
