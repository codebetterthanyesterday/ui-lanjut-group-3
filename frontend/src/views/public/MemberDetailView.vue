<script setup>
defineProps({
  slug: { type: String, required: true },
})
</script>

<template>
  <section class="page">
    <h1>Profil Anggota</h1>
    <p>
      Detail portofolio anggota <strong>{{ slug }}</strong
      >.
    </p>
  </section>
</template>
