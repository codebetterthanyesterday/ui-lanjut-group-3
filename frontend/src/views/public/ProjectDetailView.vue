<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import EmptyState from '@/components/EmptyState.vue'
import MemberAvatar from '@/components/MemberAvatar.vue'
import ProjectGallery from '@/components/public/ProjectGallery.vue'
import { setRouteImage, setRouteSeo } from '@/router/title'
import CategoryIcon from '@/components/CategoryIcon.vue'
import MediaImage from '@/components/MediaImage.vue'
import RichText from '@/components/RichText.vue'
import ProjectArt from '@/components/ProjectArt.vue'
import ProjectCard from '@/components/ProjectCard.vue'
import SkeletonBlock from '@/components/SkeletonBlock.vue'
import SkillBadge from '@/components/SkillBadge.vue'
import PageBreadcrumb from '@/components/public/PageBreadcrumb.vue'
import { resetBreadcrumbLabel, setBreadcrumbLabel } from '@/composables/useBreadcrumb'
import { useProject, useProjects } from '@/composables/useProjects'
import { usePageContent } from '@/composables/usePageContent'
import { fillText } from '@/content/text'

const { content } = usePageContent('project-detail')
const page = computed(() => content.value)

const props = defineProps({
  slug: { type: String, required: true },
  /** Isi yang belum terbit, dari pratinjau di panel anggota. */
  preview: { type: Object, default: null },
})

const { project: published, loading, loaded, error, fetchProject } = useProject()
const project = computed(() => props.preview ?? published.value)
const relatedStore = useProjects()

const STACK_TONES = ['blue', 'sage', 'lime']
const stackTone = (index) => STACK_TONES[index % STACK_TONES.length]

const isNotFound = computed(() => error.value?.status === 404)

const statusLabel = computed(() => (project.value?.featured ? 'Karya pilihan' : 'Terbit'))

// Ambil maksimal 2 proyek terkait: prioritaskan kategori sama, lalu proyek terbit lainnya.
const relatedProjects = computed(() => {
  const current = project.value
  if (!current) return []
  const others = relatedStore.projects.value.filter((item) => item.slug !== current.slug)
  const sameCategory = others.filter(
    (item) =>
      (current.category_slug && item.category_slug === current.category_slug) ||
      (current.category && item.category === current.category),
  )
  const rest = others.filter((item) => !sameCategory.includes(item))
  return [...sameCategory, ...rest].slice(0, 2)
})

const activeSlug = ref('')

async function load(slug) {
  if (props.preview) return
  activeSlug.value = slug
  resetBreadcrumbLabel()

  const payload = await fetchProject(slug)
  if (activeSlug.value !== slug || !payload?.data) return

  setBreadcrumbLabel(payload.data.title)

  if (!relatedStore.loaded.value) {
    await relatedStore.fetchProjects()
  }
}

watch(() => props.slug, load, { immediate: true })
// Judul tab dan meta description mengikuti proyek. Sampulnya menjadi gambar berbagi (E10-04)
// bila SEO halaman tidak punya gambar.
watch(
  project,
  (value) => {
    setRouteSeo(value)
    setRouteImage(value?.cover)
  },
  { immediate: true },
)
onBeforeUnmount(resetBreadcrumbLabel)
</script>

<template>
  <section class="page wrap">
    <div
      v-if="!preview && (loading || (!loaded && !error))"
      class="sk-detail"
      aria-busy="true"
      aria-label="Memuat"
    >
      <SkeletonBlock style="height: 18px; width: 220px; margin-top: 18px" />
      <SkeletonBlock style="height: clamp(56px, 8vw, 112px); width: 72%; margin-top: 22px" />
      <div class="sk-spec">
        <SkeletonBlock v-for="i in 4" :key="i" style="height: 44px" />
      </div>
      <SkeletonBlock class="sk-banner" />
    </div>

    <div v-else-if="isNotFound" class="nf">
      <p class="nf-code" aria-hidden="true"><span>4</span><span>0</span><span>4</span></p>
      <h1>{{ page.not_found.title }}</h1>
      <p class="nf-text">{{ fillText(page.not_found.text, { slug }) }}</p>
      <AppButton :to="{ name: 'projects' }" icon="arrowL">{{ page.not_found.button }}</AppButton>
    </div>

    <EmptyState
      v-else-if="error"
      err
      icon="alert"
      :title="page.not_found.error_title"
      :text="error.message"
    >
      <AppButton icon="refresh" @click="load(slug)">Coba lagi</AppButton>
    </EmptyState>

    <template v-else-if="project">
      <PageBreadcrumb v-if="!preview" />
      <h1 class="ptitle2">{{ project.title }}</h1>

      <div class="hero-spec">
        <div class="pspec">
          <div>
            <small>Kategori</small>
            <b class="cat">
              <CategoryIcon
                v-if="project.category"
                :icon="project.category_icon"
                :name="project.category"
                :slug="project.category_slug"
              />
              {{ project.category || 'Umum' }}
            </b>
          </div>
          <div>
            <small>Tahun</small>
            <b>{{ project.year || '—' }}</b>
          </div>
          <div>
            <small>Klien</small>
            <b>{{ project.client || 'Internal tim' }}</b>
          </div>
          <div>
            <small>Status</small>
            <b>{{ statusLabel }}</b>
          </div>
        </div>

        <div class="banner">
          <MediaImage
            :src="project.cover?.url"
            :alt="project.cover?.alt || project.title"
            :tone="project.tone"
            eager
          >
            <template #placeholder><ProjectArt :project="project" /></template>
          </MediaImage>
        </div>
      </div>

      <div class="pd">
        <div class="pd-side">
          <p v-if="project.summary" class="lead">{{ project.summary }}</p>

          <div v-if="project.stack?.length" class="blk">
            <h2>{{ page.labels.tech }}</h2>
            <div class="skills">
              <SkillBadge
                v-for="(tech, index) in project.stack"
                :key="tech"
                :label="tech"
                :tone="stackTone(index)"
              />
            </div>
          </div>

          <div class="blk">
            <h2>{{ page.labels.team }}</h2>
            <div v-if="project.members?.length" class="crew">
              <RouterLink
                v-for="member in project.members"
                :key="member.slug"
                :to="{ name: 'member-detail', params: { slug: member.slug } }"
              >
                <MemberAvatar :member="member" />
                <div>
                  <b>{{ member.name }}</b>
                  <small>{{ member.contribution || member.role }}</small>
                </div>
                <AppIcon name="arrowR" :size="18" />
              </RouterLink>
            </div>
            <p v-else class="muted">{{ page.labels.no_team }}</p>
          </div>
        </div>

        <div class="pd-main">
          <RichText class="story" :html="project.body_html" :text="project.body" />

          <ul v-if="project.highlights?.length" class="hl">
            <li v-for="item in project.highlights" :key="item">
              <i aria-hidden="true"><AppIcon name="check" :size="16" :stroke-width="3" /></i>
              <span>{{ item }}</span>
            </li>
          </ul>

          <div class="cta-row">
            <AppButton :to="{ name: 'contact' }" variant="accent" icon="send">
              {{ page.labels.cta }}
            </AppButton>
          </div>
        </div>
      </div>

      <!-- Galeri (E10-03): seksi disembunyikan bila kosong. -->
      <ProjectGallery
        v-if="project.gallery?.length"
        :items="project.gallery"
        :title="page.labels.gallery"
        :tone="project.tone"
      />

      <section v-if="relatedProjects.length" class="related">
        <div class="rel-head">
          <h2>{{ page.labels.related }}</h2>
          <RouterLink :to="{ name: 'projects' }" class="rel-all">
            {{ page.labels.all_projects }}
            <AppIcon name="arrowR" :size="16" />
          </RouterLink>
        </div>
        <div class="rel-grid">
          <ProjectCard v-for="item in relatedProjects" :key="item.slug" :project="item" />
        </div>
      </section>
    </template>
  </section>
</template>

<style scoped>
.sk-detail {
  display: grid;
  gap: var(--space-4);
}

.sk-spec {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--space-4);
  margin-top: var(--space-4);
}

.sk-banner {
  aspect-ratio: 2.3 / 1;
  border-radius: var(--radius-3xl);
  margin-top: var(--space-3);
}

.nf {
  padding-block: var(--space-8);
  text-align: center;
  display: grid;
  justify-items: center;
  gap: var(--space-3);
}

.nf-code {
  font-size: clamp(64px, 12vw, 140px);
  font-weight: var(--weight-black);
  letter-spacing: -0.06em;
  line-height: 0.9;
}

.nf-code span:nth-child(2) {
  color: var(--color-muted);
}

.nf h1 {
  font-size: clamp(28px, 4vw, 44px);
  font-weight: var(--weight-black);
}

.nf-text {
  color: var(--color-muted);
  font-size: var(--text-md);
  max-width: 40ch;
  margin-bottom: var(--space-2);
}

.ptitle2 {
  font-size: clamp(50px, 9.5vw, 140px);
  font-weight: var(--weight-black);
  letter-spacing: -0.055em;
  line-height: 0.88;
  margin-top: 22px;
}

.pspec {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border-top: 1.5px solid var(--color-ink);
  margin-top: var(--space-6);
}

.pspec > div {
  padding: 14px 16px 14px 0;
}

.pspec > div + div {
  padding-left: var(--space-4);
  border-left: 1px solid var(--color-line-strong);
}

.pspec small {
  display: block;
  font-weight: var(--weight-semibold);
  color: var(--color-muted);
  font-size: 13.5px;
}

.pspec b {
  font-weight: 700;
}

.cat {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.banner {
  position: relative;
  aspect-ratio: 2.3 / 1;
  margin-top: 28px;
  border-radius: var(--radius-3xl);
  overflow: hidden;
}

.banner :deep(svg) {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.pd {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr);
  gap: clamp(28px, 5vw, 80px);
  margin-top: 56px;
}

.lead {
  font-size: clamp(24px, 2.6vw, 36px);
  font-weight: var(--weight-semibold);
  letter-spacing: -0.025em;
  line-height: 1.2;
}

.blk {
  margin-top: 36px;
}

.blk h2 {
  font-size: var(--text-lg);
  margin-bottom: var(--space-3);
}

.skills {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.crew {
  display: grid;
  gap: var(--space-1);
}

.crew a {
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr) auto;
  gap: 14px;
  align-items: center;
  padding: 10px 0;
  border-bottom: 1px solid var(--color-line-strong);
  text-decoration: none;
  transition: padding-left 0.35s var(--ease-out);
}

.crew a:hover {
  padding-left: var(--space-2);
}

.crew :deep(.av) {
  width: 48px;
  height: 48px;
  border-radius: var(--radius-md);
}

.crew small {
  display: block;
  color: var(--color-muted);
  font-weight: var(--weight-semibold);
  font-size: var(--text-sm);
}

.muted {
  color: var(--color-muted);
}

.story {
  font-size: 19px;
}

.hl {
  list-style: none;
  padding: 0;
  margin: 28px 0 0;
  display: grid;
}

.hl li {
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr);
  gap: var(--space-3);
  align-items: center;
  padding: 14px 0;
  border-top: 1px solid var(--color-line-strong);
  font-weight: var(--weight-semibold);
  font-size: 17px;
}

.hl li i {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--color-accent-lime);
  color: var(--color-on-accent);
  display: grid;
  place-items: center;
  font-style: normal;
}

.cta-row {
  margin-top: 28px;
}

.related {
  margin-top: 80px;
  padding-top: var(--space-6);
  border-top: 1.5px solid var(--color-ink);
}

.rel-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: var(--space-4);
  margin-bottom: var(--space-5);
}

.rel-head h2 {
  font-size: clamp(28px, 3.6vw, 44px);
  font-weight: var(--weight-black);
  letter-spacing: -0.04em;
}

.rel-all {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 700;
  text-decoration: none;
}

.rel-all:hover {
  text-decoration: underline;
}

.rel-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
  gap: clamp(28px, 4vw, 44px) 28px;
}

@media (max-width: 900px) {
  .ptitle2 {
    margin-top: 8px;
  }

  .pspec,
  .sk-spec {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .pspec > div:nth-child(3) {
    padding-left: 0;
    border-left: 0;
  }

  .pspec > div:nth-child(n + 3) {
    border-top: 1px solid var(--color-line-strong);
  }

  .banner,
  .sk-banner {
    aspect-ratio: 4 / 3;
    margin-inline: calc(-1 * var(--gutter));
    border-radius: 0;
  }

  .pd {
    grid-template-columns: 1fr;
    margin-top: 36px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .crew a {
    transition: none;
  }
}
</style>
