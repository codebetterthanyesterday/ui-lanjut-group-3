<script setup>
import { useRoute } from 'vue-router'

const route = useRoute()
</script>

<template>
  <section class="page not-found">
    <p class="code">404</p>
    <h1>Halaman tidak ditemukan</h1>
    <p>
      Alamat <code>{{ route.fullPath }}</code> tidak ada atau sudah dipindahkan.
    </p>
    <RouterLink :to="{ name: 'home' }">Kembali ke Beranda</RouterLink>
  </section>
</template>

<style scoped>
.not-found {
  text-align: center;
  padding-block: 4rem;
}

.code {
  font-size: 4rem;
  font-weight: 900;
  margin: 0;
}
</style>
