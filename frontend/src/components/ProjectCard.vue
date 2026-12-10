<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import CategoryIcon from '@/components/CategoryIcon.vue'
import MediaImage from '@/components/MediaImage.vue'
import MemberAvatar from '@/components/MemberAvatar.vue'
import ProjectArt from '@/components/ProjectArt.vue'
import SkillBadge from '@/components/SkillBadge.vue'

/**
 * Kartu proyek untuk katalog publik, tab Karya profil anggota (E5-05),
 * dan pratinjau editor proyek (E4-05).
 */
const props = defineProps({
  project: { type: Object, required: true },
  /** Mode pratinjau: tampil sebagai artikel statis tanpa navigasi tautan. */
  preview: { type: Boolean, default: false },
})

const isLink = computed(() => !props.preview && Boolean(props.project?.slug))
const isFeatured = computed(() => Boolean(props.project?.featured ?? props.project?.is_featured))
const metaLabel = computed(() =>
  [props.project?.category, props.project?.year].filter(Boolean).join(' · '),
)
const visibleMembers = computed(() =>
  Array.isArray(props.project?.members) ? props.project.members.slice(0, 3) : [],
)
const visibleStack = computed(() =>
  Array.isArray(props.project?.stack) ? props.project.stack.slice(0, 4) : [],
)
</script>

<template>
  <component
    :is="isLink ? RouterLink : 'article'"
    v-bind="isLink ? { to: { name: 'project-detail', params: { slug: project.slug } } } : {}"
    class="work"
  >
    <div class="art">
      <!-- Sampul dari Media (E10-01); tanpa sampul tetap ilustrasi ProjectArt. -->
      <MediaImage
        :src="project.cover?.url"
        :alt="project.cover?.alt || project.title"
        :tone="project.tone"
      >
        <template #placeholder><ProjectArt :project="project" /></template>
      </MediaImage>
      <span v-if="isFeatured" class="chip-featured">
        <AppIcon name="star" :size="13" :stroke-width="2.6" />
        Pilihan
      </span>
    </div>

    <div v-if="metaLabel || visibleMembers.length" class="wm">
      <span v-if="metaLabel" class="meta">
        <CategoryIcon
          v-if="project.category"
          :icon="project.category_icon"
          :name="project.category"
          :slug="project.category_slug"
        />
        {{ metaLabel }}
      </span>
      <div v-if="visibleMembers.length" class="avs" aria-label="Anggota tim">
        <MemberAvatar
          v-for="member in visibleMembers"
          :key="member.slug || member.id || member.name"
          :member="member"
          round
        />
      </div>
    </div>

    <h3>{{ project.title || 'Judul proyek' }}</h3>
    <p v-if="project.summary">{{ project.summary }}</p>

    <div v-if="visibleStack.length" class="stack">
      <SkillBadge v-for="tech in visibleStack" :key="tech" :label="tech" tone="line" />
    </div>
  </component>
</template>

<style scoped>
.work {
  display: block;
  text-decoration: none;
  color: inherit;
}

.art {
  position: relative;
  aspect-ratio: 4 / 3;
  border-radius: var(--radius-2xl);
  overflow: hidden;
  clip-path: inset(0 round var(--radius-2xl));
  transition: clip-path 0.7s var(--ease-out);
}

.work:hover .art {
  clip-path: inset(10px round var(--radius-3xl));
}

.art :deep(svg) {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  transition: transform 1s var(--ease-out);
}

.art :deep(img) {
  transition:
    opacity var(--duration-base) var(--ease-out),
    transform 1s var(--ease-out);
}

.work:hover .art :deep(svg),
.work:hover .art :deep(img) {
  transform: scale(1.08);
}

.chip-featured {
  position: absolute;
  top: var(--space-4);
  left: var(--space-4);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 11px;
  border-radius: var(--radius-pill);
  font-size: var(--text-xs);
  font-weight: 700;
  background: var(--palette-dark);
  color: var(--palette-lime);
}

.chip-featured :deep(svg) {
  /* Jangan ikut aturan ilustrasi `.art svg` (mengisi kartu): ikon bintang tetap kecil. */
  position: static;
  width: 13px;
  height: 13px;
  transform: none;
}

.wm {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  margin-top: var(--space-4);
  font-weight: 700;
  font-size: var(--text-sm);
  color: var(--color-muted);
  min-height: 28px;
}

.meta {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.avs {
  display: flex;
  margin-left: auto;
}

.avs :deep(.av) {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  box-shadow: 0 0 0 2.5px var(--color-bg);
  margin-left: -8px;
}

.avs :deep(.av:first-child) {
  margin-left: 0;
}

h3 {
  font-size: clamp(26px, 2.6vw, 38px);
  font-weight: var(--weight-bold);
  letter-spacing: -0.04em;
  margin-top: 6px;
}

p {
  color: var(--color-muted);
  margin-top: 6px;
  max-width: 44ch;
}

.stack {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: var(--space-3);
}

@media (prefers-reduced-motion: reduce) {
  .art,
  .art :deep(svg),
  .art :deep(img) {
    transition: none;
  }
}
</style>
