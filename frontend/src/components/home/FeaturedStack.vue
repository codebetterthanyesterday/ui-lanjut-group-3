<script setup>
import { RouterLink } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import MediaImage from '@/components/MediaImage.vue'
import ProjectArt from '@/components/ProjectArt.vue'

/** Kartu karya pilihan yang menumpuk saat di-scroll (position: sticky dengan top bertingkat). */
defineProps({ projects: { type: Array, required: true } })

const TONES = {
  blue: 'var(--palette-blue)',
  sage: 'var(--palette-sage)',
  lime: 'var(--palette-lime)',
}
</script>

<template>
  <div class="stack">
    <RouterLink
      v-for="(p, i) in projects"
      :key="p.slug"
      class="stack-card"
      :to="{ name: 'project-detail', params: { slug: p.slug } }"
      :style="{ top: `${84 + i * 22}px`, '--tone': TONES[p.tone] ?? TONES.blue }"
    >
      <div class="tx">
        <div class="sm">
          <span>{{ p.category }}</span>
          <span>{{ p.year }}</span>
        </div>
        <h3>{{ p.title }}</h3>
        <p>{{ p.summary }}</p>
        <span class="lk"
          ><i><AppIcon name="arrowR" :size="20" /></i>Lihat studi kasus</span
        >
      </div>
      <div class="ar">
        <MediaImage :src="p.cover?.url" :alt="p.cover?.alt || p.title" :tone="p.tone">
          <template #placeholder><ProjectArt :project="p" /></template>
        </MediaImage>
      </div>
    </RouterLink>
  </div>
</template>

<style scoped>
.stack {
  display: grid;
  gap: 22px;
}

.stack-card {
  position: sticky;
  background: var(--tone);
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
  min-height: min(560px, 72vh);
  border-radius: 28px;
  overflow: hidden;
  color: var(--color-on-accent);
  box-shadow: var(--shadow-stack);
  transform-origin: top center;
  text-decoration: none;
}

.tx {
  padding: clamp(22px, 3.4vw, 44px);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.sm {
  display: flex;
  justify-content: space-between;
  font-weight: 700;
  font-size: 15px;
}

h3 {
  font-size: clamp(40px, 5.4vw, 84px);
  font-weight: var(--weight-black);
  letter-spacing: -0.05em;
  line-height: 0.9;
  margin-top: auto;
}

p {
  font-size: 18px;
  max-width: 34ch;
  color: var(--color-on-accent-muted);
}

.lk {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-weight: var(--weight-bold);
  margin-top: 10px;
}

.lk i {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: var(--palette-dark);
  color: var(--palette-lime);
  display: grid;
  place-items: center;
  transition: transform 0.5s var(--ease-spring);
}

.stack-card:hover .lk i {
  transform: rotate(-45deg);
}

.ar {
  position: relative;
  margin: 16px 16px 16px 0;
  border-radius: 18px;
  overflow: hidden;
}

.ar :deep(svg) {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  transition: transform 1s var(--ease-out);
}

.ar :deep(img) {
  transition:
    opacity var(--duration-base) var(--ease-out),
    transform 1s var(--ease-out);
}

.stack-card:hover .ar :deep(svg),
.stack-card:hover .ar :deep(img) {
  transform: scale(1.05);
}

@media (max-width: 900px) {
  .stack-card {
    grid-template-columns: 1fr;
    grid-template-rows: auto 240px;
    min-height: 0;
  }

  .ar {
    margin: 0 14px 14px;
  }

  h3 {
    margin-top: 18px;
  }
}
</style>
