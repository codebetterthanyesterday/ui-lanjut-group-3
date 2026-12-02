<script setup>
import { computed } from 'vue'

const props = defineProps({
  id: { type: String, default: null },
})

const isNew = computed(() => !props.id)
</script>

<template>
  <section class="page">
    <h1>{{ isNew ? 'Anggota Baru' : 'Ubah Anggota' }}</h1>
    <p v-if="!isNew">ID anggota: {{ id }}</p>
  </section>
</template>
