<script setup>
// Teks dari CMS dengan penanda _kata_ untuk huruf tipis ala prototype.
// Dirender sebagai teks biasa (bukan v-html), jadi aman dari HTML sisipan.
import { computed } from 'vue'

const props = defineProps({
  text: { type: String, default: '' },
})

const parts = computed(() =>
  props.text
    .split(/_([^_]+)_/)
    .map((value, i) => ({ value, thin: i % 2 === 1 }))
    .filter((part) => part.value),
)
</script>

<template>
  <template v-for="(part, i) in parts" :key="i"
    ><span v-if="part.thin" class="thin">{{ part.value }}</span
    ><template v-else>{{ part.value }}</template></template
  >
</template>
