<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import AppButton from '@/components/AppButton.vue'
import AppModal from '@/components/AppModal.vue'
import ProjectCard from '@/components/ProjectCard.vue'
import UiState from '@/components/UiState.vue'
import ProjectTabGallery from '@/components/admin/project-editor/ProjectTabGallery.vue'
import ProjectTabInfo from '@/components/admin/project-editor/ProjectTabInfo.vue'
import ProjectTabSeo from '@/components/admin/project-editor/ProjectTabSeo.vue'
import ProjectTabStory from '@/components/admin/project-editor/ProjectTabStory.vue'
import ProjectTabTeam from '@/components/admin/project-editor/ProjectTabTeam.vue'
import { useDraft } from '@/composables/useDraft'
import { useMembers } from '@/composables/useMembers'
import { useProjects } from '@/composables/useProjects'
import { useToast } from '@/composables/useToast'
import { useCategories } from '@/composables/useCategories'

const props = defineProps({
  id: { type: String, default: null },
})

const TABS = [
  { key: 'info', label: 'Info', component: ProjectTabInfo },
  { key: 'story', label: 'Cerita', component: ProjectTabStory },
  { key: 'gallery', label: 'Galeri', component: ProjectTabGallery },
  { key: 'team', label: 'Tim', component: ProjectTabTeam },
  { key: 'seo', label: 'SEO', component: ProjectTabSeo },
]

const FIELD_TAB_MAP = {
  title: 'info',
  slug: 'info',
  summary: 'info',
  category_id: 'info',
  year: 'info',
  client: 'info',
  tone: 'info',
  status: 'info',
  body: 'story',
  highlights: 'story',
  stack: 'story',
  cover_media_id: 'gallery',
  gallery: 'gallery',
  members: 'team',
  seo_title: 'seo',
  seo_description: 'seo',
}

const router = useRouter()
const { toast } = useToast()
const {
  projects,
  loadingDetail,
  detailError,
  saving,
  saveError,
  fieldErrors,
  fetchAdminProject,
  fetchAdminProjects,
  createProject,
  updateProject,
} = useProjects()
const { members: availableMembers, fetchMembers } = useMembers()

const isNew = computed(() => !props.id)
const activeTabKey = ref('info')
const activeTab = computed(() => TABS.find((t) => t.key === activeTabKey.value) ?? TABS[0])

const form = reactive({
  title: '',
  slug: '',
  summary: '',
  body: '',
  category_id: null,
  year: new Date().getFullYear(),
  client: '',
  status: 'draft',
  is_featured: false,
  tone: 'blue',
  coverMedia: null,
  // Galeri (E10-03): [{ media_id, url, alt, caption }], urutan array = urutan tampil.
  gallery: [],
  highlights: [],
  stack: [],
  members: [],
  seo_title: '',
  seo_description: '',
})

const localErrors = reactive({ title: '' })
const snapshot = ref(JSON.stringify(form))
const allowLeave = ref(false)
const leaveModalOpen = ref(false)
let resolveLeave = null

const isDirty = computed(() => !allowLeave.value && JSON.stringify(form) !== snapshot.value)

function markClean() {
  snapshot.value = JSON.stringify(form)
}

function handleBeforeUnload(event) {
  if (!isDirty.value) return
  event.preventDefault()
  event.returnValue = ''
}

onBeforeRouteLeave(() => {
  if (!isDirty.value) return true
  leaveModalOpen.value = true
  return new Promise((resolve) => {
    resolveLeave = resolve
  })
})

function confirmLeave(shouldLeave) {
  leaveModalOpen.value = false
  if (resolveLeave) {
    resolveLeave(shouldLeave)
    resolveLeave = null
  }
}

const { hasDraft, restoreDraft, discardDraft, clearDraft, suspend, resume } = useDraft(
  `project.draft.${props.id || 'new'}`,
  form,
)

function applyDraft() {
  restoreDraft((data) => {
    Object.assign(form, data)
  })
  toast('Draf dipulihkan.')
}

// Kategori dari /admin/categories (E10-07), termasuk yang belum dipakai proyek mana pun.
// Bila gagal dimuat, jatuh ke kategori yang terlihat di daftar proyek seperti sebelumnya.
const { categories: managedCategories, load: loadCategories } = useCategories()
const categories = computed(() => {
  if (managedCategories.value.length) {
    return managedCategories.value.map((c) => ({ id: c.id, name: c.name }))
  }
  const map = new Map()
  for (const p of projects.value) {
    if (p?.category_id && p?.category) {
      map.set(p.category_id, { id: p.category_id, name: p.category })
    }
  }
  return Array.from(map.values())
})

const previewProject = computed(() => {
  const selectedCategory = categories.value.find((c) => c.id === form.category_id)
  return {
    slug: form.slug || 'pratinjau-proyek',
    title: form.title.trim() || 'Judul proyek baru',
    summary: form.summary.trim() || 'Ringkasan singkat proyek akan tampil di sini.',
    category: selectedCategory?.name ?? 'Proyek',
    year: form.year || new Date().getFullYear(),
    tone: form.tone || 'blue',
    featured: Boolean(form.is_featured),
    cover: form.coverMedia?.url
      ? { url: form.coverMedia.url, alt: form.coverMedia.alt_text || form.title }
      : null,
    stack: form.stack,
    members: form.members,
  }
})

const completenessChecks = computed(() => [
  { key: 'title', label: 'Judul proyek', done: Boolean(form.title.trim()) },
  { key: 'summary', label: 'Ringkasan singkat', done: Boolean(form.summary.trim()) },
  { key: 'body', label: 'Cerita proyek', done: Boolean(form.body.trim()) },
  { key: 'cover', label: 'Gambar sampul', done: Boolean(form.coverMedia?.id) },
  { key: 'stack', label: 'Teknologi (stack)', done: form.stack.length > 0 },
  { key: 'highlights', label: 'Poin sorotan', done: form.highlights.length > 0 },
  { key: 'members', label: 'Anggota tim', done: form.members.length > 0 },
  {
    key: 'seo',
    label: 'Judul / deskripsi SEO',
    done: Boolean(form.seo_title.trim() || form.seo_description.trim()),
  },
])

const completenessScore = computed(() => {
  const total = completenessChecks.value.length
  const completed = completenessChecks.value.filter((item) => item.done).length
  return Math.round((completed / total) * 100)
})

function errorFor(field) {
  return localErrors[field] || fieldErrors.value[field] || ''
}

function hydrateForm(project) {
  if (!project) return
  form.title = project.title ?? ''
  form.slug = project.slug ?? ''
  form.summary = project.summary ?? ''
  form.body = project.body ?? ''
  form.category_id = project.category_id ?? null
  form.year = project.year ?? new Date().getFullYear()
  form.client = project.client ?? ''
  form.status = project.status ?? 'draft'
  form.is_featured = Boolean(project.featured ?? project.is_featured)
  form.tone = project.tone ?? 'blue'
  // Sampul dari relasi `cover` (E10-01); dulu cover_url tidak pernah dikirim API sehingga kosong.
  form.coverMedia = project.cover_media_id
    ? {
        id: project.cover_media_id,
        url: project.cover?.url ?? '',
        alt_text: project.cover?.alt ?? project.title ?? '',
      }
    : null
  form.gallery = Array.isArray(project.gallery)
    ? project.gallery.map((image) => ({
        media_id: image.id,
        url: image.url ?? '',
        alt: image.alt ?? '',
        caption: image.caption ?? '',
      }))
    : []
  form.highlights = Array.isArray(project.highlights) ? [...project.highlights] : []
  form.stack = Array.isArray(project.stack) ? [...project.stack] : []
  form.members = Array.isArray(project.members)
    ? project.members.map((m) => ({
        id: m.id,
        slug: m.slug,
        name: m.name,
        role: m.role,
        tone: m.tone,
        contribution: m.contribution ?? '',
      }))
    : []
  form.seo_title = project.seo_title ?? ''
  form.seo_description = project.seo_description ?? ''
}

async function loadInitial() {
  await Promise.allSettled([fetchMembers(), fetchAdminProjects(), loadCategories()])
  if (!isNew.value) {
    suspend()
    const payload = await fetchAdminProject(props.id)
    // API mengembalikan { data: proyek }; dulu seluruh payload yang diisi ke form sehingga kosong.
    hydrateForm(payload?.data ?? payload)
    resume()
  }
  markClean()
}

onMounted(() => {
  window.addEventListener('beforeunload', handleBeforeUnload)
  loadInitial()
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', handleBeforeUnload)
})

function buildPayload() {
  return {
    title: form.title.trim(),
    slug: form.slug.trim() || null,
    summary: form.summary.trim() || null,
    body: form.body.trim() || null,
    category_id: form.category_id || null,
    year: form.year ? Number(form.year) : null,
    client: form.client.trim() || null,
    status: form.status,
    is_featured: Boolean(form.is_featured),
    tone: form.tone,
    cover_media_id: form.coverMedia?.id ?? null,
    gallery: form.gallery.map(({ media_id, caption }) => ({
      media_id,
      caption: caption.trim() || null,
    })),
    highlights: form.highlights,
    stack: form.stack,
    members: form.members.map((m) => ({
      id: m.id,
      contribution: m.contribution?.trim() || null,
    })),
    seo_title: form.seo_title.trim() || null,
    seo_description: form.seo_description.trim() || null,
  }
}

function focusFirstErrorTab() {
  const firstKey = Object.keys(fieldErrors.value)[0]
  if (!firstKey) return
  const baseKey = firstKey.split('.')[0]
  if (FIELD_TAB_MAP[baseKey]) {
    activeTabKey.value = FIELD_TAB_MAP[baseKey]
  }
}

async function submit(targetStatus = null) {
  localErrors.title = form.title.trim() ? '' : 'Judul proyek wajib diisi.'
  if (localErrors.title) {
    activeTabKey.value = 'info'
    return
  }

  if (typeof targetStatus === 'string') {
    form.status = targetStatus
  }

  const payload = buildPayload()
  const saved = isNew.value
    ? await createProject(payload)
    : await updateProject(props.id, payload)

  if (!saved) {
    focusFirstErrorTab()
    return
  }

  clearDraft()
  allowLeave.value = true
  const msg =
    form.status === 'published'
      ? 'Proyek berhasil diterbitkan.'
      : isNew.value
        ? 'Draf proyek disimpan.'
        : 'Perubahan proyek disimpan.'
  toast(msg)
  router.push({ name: 'admin-projects' })
}
</script>

<template>
  <section class="page editor-page">
    <header class="editor-head">
      <div>
        <h1>{{ isNew ? 'Proyek Baru' : 'Ubah Proyek' }}</h1>
        <p class="subtitle">Kelola informasi, cerita, media, tim, dan SEO proyek.</p>
      </div>
      <div class="head-actions">
        <AppButton :to="{ name: 'admin-projects' }" variant="ghost">Kembali</AppButton>
        <AppButton type="button" variant="soft" :loading="saving" @click="submit('draft')">
          Simpan draf
        </AppButton>
        <AppButton type="button" :loading="saving" icon="check" @click="submit('published')">
          Terbitkan
        </AppButton>
      </div>
    </header>

    <UiState :loading="!isNew && loadingDetail" :error="detailError" @retry="loadInitial">
      <div v-if="hasDraft" class="draft-banner" role="status">
        <span>Ada draf otomatis yang belum disimpan. Lanjutkan draf?</span>
        <div class="draft-actions">
          <AppButton type="button" size="sm" variant="soft" @click="applyDraft">
            Pulihkan draf
          </AppButton>
          <AppButton type="button" size="sm" variant="ghost" @click="discardDraft">
            Buang
          </AppButton>
        </div>
      </div>

      <div class="editor-layout">
        <form class="editor-form" novalidate @submit.prevent="submit">
          <p v-if="saveError && saveError.status !== 422" class="alert" role="alert">
            {{ saveError.message }}
          </p>

          <nav class="tabs" aria-label="Bagian editor proyek">
            <button
              v-for="tab in TABS"
              :key="tab.key"
              type="button"
              class="tab-btn"
              :class="{ active: activeTabKey === tab.key }"
              @click="activeTabKey = tab.key"
            >
              {{ tab.label }}
            </button>
          </nav>

          <div class="tab-panel">
            <component
              :is="activeTab.component"
              :model-value="form"
              :categories="categories"
              :available-members="availableMembers"
              :error-for="errorFor"
              @update:model-value="Object.assign(form, $event)"
            />
          </div>
        </form>

        <aside class="preview-panel" aria-label="Pratinjau langsung kartu proyek">
          <div class="preview-sticky">
            <p class="preview-label">Pratinjau langsung</p>
            <ProjectCard :project="previewProject" preview />

            <section class="completeness-card" aria-label="Skor kelengkapan konten">
              <div class="completeness-head">
                <span>Kelengkapan konten</span>
                <strong>{{ completenessScore }}%</strong>
              </div>
              <div
                class="completeness-track"
                role="progressbar"
                :aria-valuenow="completenessScore"
                aria-valuemin="0"
                aria-valuemax="100"
              >
                <div class="completeness-fill" :style="{ width: `${completenessScore}%` }" />
              </div>
              <ul class="completeness-list">
                <li
                  v-for="item in completenessChecks"
                  :key="item.key"
                  :class="{ done: item.done }"
                >
                  <span aria-hidden="true">{{ item.done ? '✓' : '○' }}</span>
                  <span>{{ item.label }}</span>
                </li>
              </ul>
            </section>
          </div>
        </aside>
      </div>
    </UiState>

    <AppModal
      :open="leaveModalOpen"
      title="Perubahan belum disimpan"
      @close="confirmLeave(false)"
    >
      <p>Perubahan pada proyek ini belum disimpan ke server. Yakin ingin meninggalkan halaman?</p>
      <template #footer>
        <AppButton type="button" variant="ghost" @click="confirmLeave(false)">
          Tetap di halaman
        </AppButton>
        <AppButton type="button" variant="danger" class="confirm-leave" @click="confirmLeave(true)">
          Tinggalkan
        </AppButton>
      </template>
    </AppModal>
  </section>
</template>

<style scoped>
.editor-page {
  display: grid;
  gap: var(--space-5);
}

.editor-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-4);
}

.editor-head h1 {
  margin: 0;
}

.subtitle {
  margin: var(--space-1) 0 0;
  color: var(--color-muted);
}

.head-actions {
  display: flex;
  gap: var(--space-2);
}

.editor-layout {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: var(--space-5);
  align-items: start;
}

.editor-form {
  display: grid;
  gap: var(--space-4);
}

.preview-panel {
  min-width: 0;
}

.preview-sticky {
  position: sticky;
  top: var(--space-5);
  display: grid;
  gap: var(--space-3);
}

.preview-label {
  margin: 0;
  font-size: var(--text-xs);
  font-weight: var(--weight-bold);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--color-muted);
}

@media (max-width: 900px) {
  .editor-layout {
    grid-template-columns: 1fr;
  }

  .preview-sticky {
    position: static;
  }
}

.tabs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  border-bottom: 1px solid var(--color-line);
  padding-bottom: var(--space-3);
}

.tab-btn {
  padding: 8px 16px;
  border-radius: var(--radius-pill);
  border: 1.5px solid var(--color-line-strong);
  background: var(--color-surface);
  color: var(--color-ink);
  font-weight: var(--weight-bold);
  cursor: pointer;
  transition:
    background-color var(--duration-fast) var(--ease-out),
    border-color var(--duration-fast) var(--ease-out);
}

.tab-btn.active {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: var(--color-on-primary);
}

.tab-panel {
  padding: var(--space-5);
  border-radius: var(--radius-xl);
  border: 1px solid var(--color-line);
  background: var(--color-surface);
}

.alert {
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-lg);
  background: var(--color-danger-bg);
  color: var(--color-danger);
  font-weight: var(--weight-semibold);
}

.draft-banner {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-line-strong);
  background: color-mix(in srgb, var(--color-accent-lime) 30%, var(--color-surface));
  font-weight: var(--weight-semibold);
}

.draft-actions {
  display: flex;
  gap: var(--space-2);
}

.completeness-card {
  display: grid;
  gap: var(--space-3);
  padding: var(--space-4);
  border-radius: var(--radius-xl);
  border: 1px solid var(--color-line);
  background: var(--color-surface);
}

.completeness-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-size: var(--text-sm);
  font-weight: var(--weight-bold);
}

.completeness-track {
  height: 8px;
  border-radius: var(--radius-pill);
  background: var(--color-surface-2);
  overflow: hidden;
}

.completeness-fill {
  height: 100%;
  background: var(--color-primary);
  transition: width var(--duration-base) var(--ease-out);
}

.completeness-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 6px;
  font-size: var(--text-xs);
  color: var(--color-muted);
}

.completeness-list li {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.completeness-list li.done {
  color: var(--color-ink);
  font-weight: var(--weight-semibold);
}
</style>
