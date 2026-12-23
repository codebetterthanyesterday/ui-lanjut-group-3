<script setup>
import { computed, onMounted, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import SiteHeader from '@/components/public/SiteHeader.vue'
import SiteAmbient from '@/components/public/SiteAmbient.vue'
import SiteDock from '@/components/public/SiteDock.vue'
import SiteFooter from '@/components/public/SiteFooter.vue'
import { useMembers } from '@/composables/useMembers'
import { useProjectCount } from '@/composables/useProjects'
import { useBreadcrumb, resetBreadcrumbLabel } from '@/composables/useBreadcrumb'
import { pageLeft } from '@/router/transition'

const route = useRoute()

// Data anggota untuk dropdown Tim. Kalau API gagal, dropdown cukup berisi "Lihat seluruh tim".
const { members, fetchMembers } = useMembers()
const { projectCount, loadProjectCount } = useProjectCount()
onMounted(() => {
  fetchMembers()
  loadProjectCount()
})

// Judul app bar HP: label dinamis halaman (mis. nama anggota) atau meta.title. Beranda tanpa judul.
const { items } = useBreadcrumb('Beranda', 'home')
const title = computed(() => (route.name === 'home' ? '' : (items.value.at(-1)?.label ?? '')))

watch(() => route.fullPath, resetBreadcrumbLabel)
</script>

<template>
  <div class="public-layout glass">
    <SiteAmbient />
    <SiteHeader :title="title" :members="members" :project-count="projectCount" />

    <main class="pub">
      <!-- Halaman lama keluar dulu (out-in), baru scroll dipindah dan halaman baru masuk.
           Footer ikut bertransisi bersama halaman agar tidak melompat ke atas saat jeda. -->
      <RouterView v-slot="{ Component, route: page }">
        <Transition name="pg" mode="out-in" @after-leave="pageLeft">
          <div :key="page.path">
            <component :is="Component" />
            <SiteFooter v-if="page.name !== 'not-found'" />
          </div>
        </Transition>
      </RouterView>
    </main>

    <SiteDock :members="members" />
  </div>
</template>

<style scoped>
.public-layout {
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
}

.pub {
  flex: 1;
}

@media (max-width: 900px) {
  /* Ruang kosong di bawah agar konten tidak tertutup dock */
  .pub {
    padding-bottom: calc(env(safe-area-inset-bottom, 0px) + 104px);
  }
}
</style>
