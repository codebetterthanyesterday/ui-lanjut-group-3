<script setup>
import { computed, onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import UiState from '@/components/UiState.vue'
import HomeHero from '@/components/home/HomeHero.vue'
import MemberBands from '@/components/home/MemberBands.vue'
import TechMarquee from '@/components/home/TechMarquee.vue'
import FeaturedStack from '@/components/home/FeaturedStack.vue'
import ServiceList from '@/components/home/ServiceList.vue'
import ContactCta from '@/components/home/ContactCta.vue'
import { useMembers } from '@/composables/useMembers'
import { useProjectCount, useProjects } from '@/composables/useProjects'
import { useSiteSettings } from '@/composables/useSiteSettings'
import { getDefaults } from '@/content'

const HOME = getDefaults('home')
const settings = useSiteSettings()
const team = useMembers()
const featured = useProjects()
const { projectCount, loadProjectCount } = useProjectCount()

const availableCount = computed(() => team.members.value.filter((m) => m.available).length)

// Pita anggota tampil selebar layar; skeleton, error, dan kosong tetap di dalam .wrap.
const bandsReady = computed(
  () => team.loaded.value && !team.error.value && team.members.value.length > 0,
)

function loadFeatured() {
  return featured.fetchProjects({ featured: 1 })
}

onMounted(() => {
  team.fetchMembers()
  loadFeatured()
  loadProjectCount()
})
</script>

<template>
  <div class="home">
    <HomeHero
      :words="HOME.hero.words"
      :lede="settings.hero?.lede ?? HOME.hero.lede"
      :cities="HOME.hero.cities"
      :since="HOME.hero.since"
      :available-count="availableCount"
      :member-count="team.members.value.length || null"
    />

    <section class="bands-wrap" :class="{ wrap: !bandsReady }">
      <UiState
        :loading="team.loading.value || (!team.loaded.value && !team.error.value)"
        :error="team.error.value"
        :empty="team.members.value.length === 0"
        :rows="3"
        error-title="Gagal memuat anggota"
        empty-title="Belum ada anggota"
        empty-icon="users"
        @retry="team.fetchMembers"
      >
        <template #loading>
          <div class="sk-bands" aria-hidden="true"></div>
        </template>
        <MemberBands :members="team.members.value" />
      </UiState>
    </section>

    <TechMarquee :items="HOME.stack.items" />

    <section class="wrap sec">
      <div class="sec-t">
        <h2 class="h2">Karya<br /><span class="thin">pilihan</span></h2>
        <p class="note">Dipilih tim dari dashboard admin. Scroll, kartunya akan menumpuk.</p>
      </div>

      <UiState
        :loading="featured.loading.value || (!featured.loaded.value && !featured.error.value)"
        :error="featured.error.value"
        :empty="featured.projects.value.length === 0"
        skeleton="works"
        error-title="Gagal memuat karya"
        empty-title="Belum ada karya pilihan"
        empty-text="Tandai proyek sebagai unggulan dari dashboard admin."
        empty-icon="grid"
        @retry="loadFeatured"
      >
        <FeaturedStack :projects="featured.projects.value" />
      </UiState>

      <div class="all">
        <RouterLink :to="{ name: 'projects' }" class="biglink">
          <span class="t"
            >Semua karya<template v-if="projectCount"> ({{ projectCount }})</template></span
          >
          <span class="circ"><AppIcon name="arrowR" :size="22" /></span>
        </RouterLink>
      </div>
    </section>

    <section class="wrap sec no-top">
      <ServiceList :services="HOME.services.items" :members="team.members.value" />
    </section>

    <section class="wrap cta-wrap">
      <ContactCta />
    </section>
  </div>
</template>

<style scoped>
.sk-bands {
  height: clamp(360px, 58vh, 560px);
  margin-top: clamp(32px, 5vw, 64px);
  border-radius: var(--radius-2xl);
  background: var(--color-surface-2);
  animation: fade 1.3s ease-in-out infinite alternate;
}

@keyframes fade {
  to {
    opacity: 0.5;
  }
}

.bands-wrap :deep(.state) {
  margin-top: clamp(32px, 5vw, 64px);
}

.sec {
  padding-block: clamp(56px, 8vw, 120px);
}

.no-top {
  padding-top: 0;
}

.sec-t {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: clamp(28px, 4vw, 48px);
}

.h2 {
  font-size: clamp(40px, 6.4vw, 96px);
  font-weight: var(--weight-black);
  letter-spacing: -0.05em;
  line-height: 0.9;
}

.thin {
  font-weight: var(--weight-thin);
}

.note {
  font-weight: var(--weight-semibold);
  color: var(--color-muted);
  max-width: 30ch;
  font-size: var(--text-base);
}

.all {
  margin-top: 44px;
}

.biglink {
  display: inline-flex;
  align-items: center;
  gap: 0.35em;
  font-weight: var(--weight-bold);
  font-size: clamp(26px, 3.4vw, 44px);
  letter-spacing: -0.03em;
  text-decoration: none;
}

.biglink .circ {
  width: 1.25em;
  height: 1.25em;
  border-radius: 50%;
  background: var(--color-accent-lime);
  color: var(--color-on-accent);
  display: grid;
  place-items: center;
  transition: transform 0.5s var(--ease-spring);
}

.biglink:hover .circ {
  transform: rotate(-45deg) scale(1.08);
}

.biglink .t {
  background: linear-gradient(currentColor, currentColor) left bottom / 0 3px no-repeat;
  transition: background-size 0.5s var(--ease-out);
}

.biglink:hover .t {
  background-size: 100% 3px;
}

.cta-wrap {
  padding-bottom: 40px;
}
</style>
