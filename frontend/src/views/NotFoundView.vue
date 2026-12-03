<script setup>
import { useRoute } from 'vue-router'
import AppButton from '@/components/AppButton.vue'

const route = useRoute()
</script>

<template>
  <section class="page not-found">
    <p class="code">404</p>
    <h1>Halaman tidak ditemukan</h1>
    <p>
      Alamat <code>{{ route.fullPath }}</code> tidak ada atau sudah dipindahkan.
    </p>
    <AppButton :to="{ name: 'home' }" icon="home">Ke beranda</AppButton>
  </section>
</template>

<style scoped>
.not-found {
  text-align: center;
  padding-block: 4rem;
}

.not-found p:not(.code) {
  margin-bottom: var(--space-5);
}

.code {
  font-size: 4rem;
  font-weight: 900;
  margin: 0;
}
</style>
