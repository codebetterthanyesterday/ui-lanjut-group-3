<script setup>
defineProps({
  slug: { type: String, required: true },
})
</script>

<template>
  <section class="page">
    <h1>Detail Proyek</h1>
    <p>
      Studi kasus proyek <strong>{{ slug }}</strong
      >.
    </p>
  </section>
</template>
