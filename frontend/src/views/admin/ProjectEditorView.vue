<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { RouterLink, onBeforeRouteLeave, useRouter } from 'vue-router'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppModal from '@/components/AppModal.vue'
import FormLock from '@/components/FormLock.vue'
import ProjectArt from '@/components/ProjectArt.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import UiState from '@/components/UiState.vue'
import ActionMenu from '@/components/admin/ActionMenu.vue'
import CollapseSection from '@/components/admin/CollapseSection.vue'
import EditorBar from '@/components/admin/EditorBar.vue'
import ProjectTabGallery from '@/components/admin/project-editor/ProjectTabGallery.vue'
import ProjectTabInfo from '@/components/admin/project-editor/ProjectTabInfo.vue'
import ProjectTabSeo from '@/components/admin/project-editor/ProjectTabSeo.vue'
import ProjectTabStory from '@/components/admin/project-editor/ProjectTabStory.vue'
import ProjectTabTeam from '@/components/admin/project-editor/ProjectTabTeam.vue'
import { apiFetch } from '@/composables/useApi'
import { useDraft } from '@/composables/useDraft'
import { useFormState } from '@/composables/useFormState'
import { useMembers } from '@/composables/useMembers'
import { providePendingUploads } from '@/composables/usePendingUploads'
import { useProjects } from '@/composables/useProjects'
import { hasContent, plainText } from '@/utils/richText'
import { useSections } from '@/composables/useSections'
import { useToast } from '@/composables/useToast'
import { useCategories } from '@/composables/useCategories'

const props = defineProps({
  id: { type: String, default: null },
})

const SECTIONS = [
  { key: 'info', title: 'Informasi', component: ProjectTabInfo },
  { key: 'story', title: 'Cerita', component: ProjectTabStory },
  { key: 'gallery', title: 'Gambar', component: ProjectTabGallery },
  { key: 'team', title: 'Tim', component: ProjectTabTeam },
  { key: 'seo', title: 'SEO', component: ProjectTabSeo },
]

const FIELD_SECTION = {
  title: 'info',
  slug: 'info',
  summary: 'info',
  category_id: 'info',
  year: 'info',
  client: 'info',
  tone: 'info',
  body: 'story',
  highlights: 'story',
  stack: 'story',
  cover_media_id: 'gallery',
  gallery: 'gallery',
  members: 'team',
  lead_member_id: 'team',
  seo_title: 'seo',
  seo_description: 'seo',
}

const router = useRouter()
const { toast } = useToast()
const {
  projects,
  loadingDetail,
  detailError,
  saveError,
  fieldErrors,
  fetchAdminProject,
  fetchAdminProjects,
  createProject,
  updateProject,
} = useProjects()
const { members: availableMembers, fetchMembers } = useMembers()

const isNew = computed(() => !props.id)
const { open, allOpen, reveal, toggleAll } = useSections(
  SECTIONS.map((section) => section.key),
  ['info'],
)

const form = reactive({
  title: '',
  slug: '',
  summary: '',
  body: '',
  category_id: null,
  year: new Date().getFullYear(),
  client: '',
  is_featured: false,
  tone: 'blue',
  coverMedia: null,
  // Galeri (E10-03): [{ media_id, url, alt, caption }], urutan array = urutan tampil.
  gallery: [],
  highlights: [],
  stack: [],
  members: [],
  lead_member_id: null,
  /** Versi yang sedang diubah; ikut di draf lokal supaya draf basi tidak menimpa isi baru. */
  version: null,
  team_version: null,
  seo_title: '',
  seo_description: '',
})

const localErrors = reactive({ title: '' })
const snapshot = ref(JSON.stringify(form))
const allowLeave = ref(false)
const leaveModalOpen = ref(false)
let resolveLeave = null

const isDirty = computed(() => !allowLeave.value && JSON.stringify(form) !== snapshot.value)

const { submitting, isRunning, run, saveReason } = useFormState({ dirty: isDirty })
const { uploading } = providePendingUploads()
const UPLOAD_REASON = 'Tunggu sampai gambar selesai diunggah.'

/** Terbitkan mengubah status, jadi tetap aktif walau isinya tidak berubah. */
const publishBlock = computed(() => (uploading.value ? UPLOAD_REASON : ''))
/** Proyek baru tetap bisa ditekan supaya isian yang kurang ditunjukkan. */
const saveBlock = computed(() => publishBlock.value || (isNew.value ? '' : saveReason.value))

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
  { key: 'body', label: 'Cerita proyek', done: hasContent(form.body) },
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

const server = ref(null)
/** Status di server. Hanya berubah lewat aksi Terbitkan, Kembalikan ke draf, atau Arsipkan. */
const status = computed(() => server.value?.status ?? 'draft')
const savedTeam = ref('')

function hydrateForm(project) {
  if (!project) return
  form.title = project.title ?? ''
  form.slug = project.slug ?? ''
  form.summary = project.summary ?? ''
  form.body = project.body ?? ''
  form.category_id = project.category_id ?? null
  form.year = project.year ?? new Date().getFullYear()
  form.client = project.client ?? ''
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
        status: m.status,
      }))
    : []
  form.lead_member_id = project.lead?.id ?? null
  form.version = project.version ?? null
  form.team_version = project.team_version ?? null
  server.value = project
  savedTeam.value = JSON.stringify(teamPayload())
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
    // Pengamat draf baru berjalan pada tick berikutnya; isi dari server bukan perubahan pengguna.
    await nextTick()
    resume()
    markClean()
  }
}

onMounted(() => {
  window.addEventListener('beforeunload', handleBeforeUnload)
  loadInitial()
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', handleBeforeUnload)
})

/** Tim dan ketua hanya dikirim bila diubah, supaya perubahan dari anggota tidak tertimpa. */
function teamPayload() {
  return {
    lead_member_id: form.lead_member_id,
    members: form.members.map((m) => ({
      id: m.id,
      contribution: m.contribution?.trim() || null,
    })),
  }
}

function buildPayload() {
  const team = teamPayload()
  return {
    ...(isNew.value || JSON.stringify(team) !== savedTeam.value
      ? { ...team, ...(form.team_version ? { team_version: form.team_version } : {}) }
      : {}),
    ...(form.version ? { version: form.version } : {}),
    title: form.title.trim(),
    slug: form.slug.trim() || null,
    summary: form.summary.trim() || null,
    body: form.body.trim() || null,
    category_id: form.category_id || null,
    year: form.year ? Number(form.year) : null,
    client: form.client.trim() || null,
    is_featured: Boolean(form.is_featured),
    tone: form.tone,
    cover_media_id: form.coverMedia?.id ?? null,
    gallery: form.gallery.map(({ media_id, caption }) => ({
      media_id,
      caption: caption.trim() || null,
    })),
    highlights: form.highlights,
    stack: form.stack,
    seo_title: form.seo_title.trim() || null,
    seo_description: form.seo_description.trim() || null,
  }
}

/** Bagian yang memuat isian bermasalah; dipakai untuk menandai dan membukanya. */
const invalidSections = computed(() => {
  const fields = Object.keys(fieldErrors.value).map((key) => key.split('.')[0])
  if (localErrors.title) fields.push('title')
  return new Set(fields.map((field) => FIELD_SECTION[field]).filter(Boolean))
})

const count = (list, noun) => (list.length ? `${list.length} ${noun}` : '')
const join = (...parts) => parts.filter(Boolean).join(' · ') || 'Belum diisi'

/** Ringkasan isi tiap bagian saat tertutup. */
const summaries = computed(() => ({
  info: join(form.title.trim(), previewProject.value.category, form.year),
  story: join(plainText(form.body).slice(0, 80), form.stack.join(', ')),
  gallery: join(form.coverMedia ? 'Sampul terpasang' : '', count(form.gallery, 'gambar galeri')),
  team: join(form.members.map((member) => member.name).join(', ')),
  seo: form.seo_title.trim() || form.seo_description.trim() || 'Mengikuti judul dan ringkasan',
}))

const showChecks = ref(false)

/** Hal dari ketua yang perlu diketahui admin sebelum mengubah isi di sini. */
const leadNotice = computed(() => {
  const project = server.value
  if (!project) return ''
  if (project.pending_review === 'archive') return 'Ketua meminta proyek ini ditarik dari situs.'
  if (project.has_changes)
    return 'Ketua punya perubahan yang belum disetujui. Jika kamu mengubah isinya di sini, hanya salah satu versi yang bisa dipakai.'
  if (project.pending_review)
    return 'Proyek ini menunggu tinjauan. Menerbitkannya dari sini sekaligus menyetujui pengajuannya.'
  return ''
})

// ---- Bentrok: proyek berubah di server sejak dibuka di sini ----
const stale = computed(() => !isNew.value && saveError.value?.status === 409)
/** Status tujuan dari simpan terakhir, supaya "Timpa" mengulang aksi yang sama. */
let lastTarget = null

const reloadServer = () =>
  run('reload', async () => {
    clearDraft()
    saveError.value = null
    await loadInitial()
  })

const overwrite = () => run('overwrite', loadThenSave)

async function loadThenSave() {
  try {
    const { data } = await apiFetch(`/admin/projects/${encodeURIComponent(props.id)}`)
    form.version = data.version
    form.team_version = data.team_version
    await save(lastTarget)
  } catch (err) {
    toast(err.message, { bad: true })
  }
}

const SAVED_AS = {
  published: 'Proyek berhasil diterbitkan.',
  draft: 'Proyek dikembalikan ke draf dan tidak tampil di situs.',
  archived: 'Proyek diarsipkan dan tidak tampil di situs.',
}

/** Tanpa `target`, status tidak dikirim sehingga proyek terbit tetap terbit. */
function submit(target = null) {
  const reason = target ? publishBlock.value : saveBlock.value
  // Lewat Enter di dalam form, tombolnya tidak ikut tertekan sehingga alasannya disampaikan di sini.
  if (reason) return toast(reason)
  return run(target ?? 'save', () => save(target))
}

async function save(target) {
  localErrors.title = form.title.trim() ? '' : 'Judul proyek wajib diisi.'
  if (localErrors.title) {
    reveal('info')
    return
  }

  lastTarget = target
  const payload = { ...buildPayload(), ...(target ? { status: target } : {}) }
  const saved = isNew.value ? await createProject(payload) : await updateProject(props.id, payload)

  if (!saved) {
    reveal(...invalidSections.value)
    toast(saveError.value?.message || 'Periksa kembali isian yang ditandai.', { bad: true })
    return
  }

  clearDraft()
  allowLeave.value = true
  toast(
    SAVED_AS[target] ??
      (status.value === 'draft' ? 'Draf proyek disimpan.' : 'Perubahan proyek disimpan.'),
  )
  router.push({ name: 'admin-projects' })
}
</script>

<template>
  <section class="page">
    <EditorBar
      :title="isNew ? 'Proyek baru' : form.title || 'Ubah proyek'"
      :back="{ name: 'admin-projects' }"
      back-label="Kembali ke daftar proyek"
    >
      <template #status>
        <StatusBadge kind="project" :status="status" />
        <span v-if="isDirty"> · Belum disimpan</span>
      </template>
      <template v-if="isNew || server">
        <ActionMenu
          v-if="!isNew"
          label="Aksi lain"
          :busy="isRunning('draft') || isRunning('archived')"
          :disabled="submitting || uploading"
          :disabled-reason="publishBlock"
        >
          <button v-if="status !== 'draft'" type="button" @click="submit('draft')">
            <AppIcon name="refresh" :size="18" />Kembalikan ke draf
          </button>
          <button v-if="status !== 'archived'" type="button" @click="submit('archived')">
            <AppIcon name="archive" :size="18" />Arsipkan
          </button>
        </ActionMenu>
        <AppButton
          v-if="status === 'published'"
          icon="check"
          :loading="isRunning('save')"
          :disabled="submitting || Boolean(saveBlock)"
          :disabled-reason="saveBlock"
          @click="submit()"
        >
          Simpan perubahan
        </AppButton>
        <template v-else>
          <AppButton
            variant="soft"
            :loading="isRunning('save')"
            :disabled="submitting || Boolean(saveBlock)"
            :disabled-reason="saveBlock"
            @click="submit()"
          >
            {{ status === 'draft' ? 'Simpan draf' : 'Simpan' }}
          </AppButton>
          <AppButton
            icon="check"
            :loading="isRunning('published')"
            :disabled="submitting || uploading"
            :disabled-reason="publishBlock"
            @click="submit('published')"
          >
            Terbitkan
          </AppButton>
        </template>
      </template>
    </EditorBar>

    <UiState :loading="!isNew && loadingDetail" :error="detailError" @retry="loadInitial">
      <div v-if="hasDraft" class="notice draft-banner" role="status">
        <span>Ada draf otomatis yang belum disimpan.</span>
        <span>
          <AppButton size="sm" variant="ghost" :disabled="submitting" @click="discardDraft"
            >Buang</AppButton
          >
          <AppButton size="sm" variant="primary" :disabled="submitting" @click="applyDraft"
            >Pulihkan draf</AppButton
          >
        </span>
      </div>
      <div v-if="stale" class="notice danger" role="alert">
        <span>Proyek ini diubah orang lain setelah kamu membukanya.</span>
        <span>
          <AppButton
            size="sm"
            variant="ghost"
            :loading="isRunning('reload')"
            :disabled="submitting"
            @click="reloadServer"
          >
            Pakai versi terbaru
          </AppButton>
          <AppButton
            size="sm"
            variant="soft"
            :loading="isRunning('overwrite')"
            :disabled="submitting"
            @click="overwrite"
          >
            Timpa dengan isianku
          </AppButton>
        </span>
      </div>
      <div v-if="leadNotice" class="notice" role="status">
        <span>{{ leadNotice }}</span>
        <RouterLink
          v-if="server.pending_review"
          :to="{ name: 'admin-projects', query: { review: server.id } }"
        >
          Buka tinjauan
        </RouterLink>
      </div>
      <p v-if="saveError && !stale && saveError.status !== 422" class="notice danger" role="alert">
        {{ saveError.message }}
      </p>

      <div class="editor">
        <form novalidate @submit.prevent="submit()">
          <div class="editor-tools">
            <span>{{ SECTIONS.length }} bagian</span>
            <button type="button" class="text-button" @click="toggleAll">
              {{ allOpen ? 'Ciutkan semua' : 'Buka semua' }}
            </button>
          </div>
          <div class="leaf">
            <CollapseSection
              v-for="section in SECTIONS"
              :key="section.key"
              v-model:open="open[section.key]"
              :title="section.title"
              :summary="summaries[section.key]"
              :invalid="invalidSections.has(section.key)"
            >
              <FormLock :locked="submitting">
                <component
                  :is="section.component"
                  :model-value="form"
                  :categories="categories"
                  :available-members="availableMembers"
                  :error-for="errorFor"
                  @update:model-value="Object.assign(form, $event)"
                />
              </FormLock>
            </CollapseSection>
          </div>
        </form>

        <aside class="editor-side" aria-label="Pratinjau langsung kartu proyek">
          <div class="leaf preview-panel">
            <div class="preview-art"><ProjectArt :project="previewProject" /></div>
            <div class="preview-text">
              <small>{{ previewProject.category }} · {{ previewProject.year }}</small>
              <h2>{{ previewProject.title }}</h2>
              <p>{{ previewProject.summary }}</p>
            </div>
            <section class="completeness-card" aria-label="Skor kelengkapan konten">
              <div class="completeness-head">
                <span>Kelengkapan</span>
                <strong>{{ completenessScore }}%</strong>
              </div>
              <div
                class="completeness-track"
                role="progressbar"
                aria-label="Kelengkapan konten"
                :aria-valuenow="completenessScore"
                aria-valuemin="0"
                aria-valuemax="100"
              >
                <div class="completeness-fill" :style="{ width: `${completenessScore}%` }" />
              </div>
              <button
                type="button"
                class="text-button"
                :aria-expanded="showChecks"
                @click="showChecks = !showChecks"
              >
                {{ showChecks ? 'Sembunyikan rincian' : 'Lihat yang belum diisi' }}
              </button>
              <ul v-show="showChecks" class="plain-list completeness-list">
                <li v-for="item in completenessChecks" :key="item.key" :class="{ done: item.done }">
                  <AppIcon :name="item.done ? 'check' : 'plus'" :size="14" />
                  {{ item.label }}
                </li>
              </ul>
            </section>
          </div>
        </aside>
      </div>
    </UiState>

    <AppModal :open="leaveModalOpen" title="Perubahan belum disimpan" @close="confirmLeave(false)">
      <p class="sb2">
        Perubahan pada proyek ini belum disimpan ke server. Yakin ingin meninggalkan halaman?
      </p>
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
.editor-bar :deep(.chip) {
  font-size: inherit;
}

.preview-panel {
  overflow: hidden;
}

.preview-art {
  aspect-ratio: 4 / 3;
  overflow: hidden;
}

.preview-art :deep(:is(svg, img)) {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.preview-text {
  min-width: 0;
  padding: 18px 20px 20px;
  overflow-wrap: anywhere;
}

.preview-text small {
  color: var(--color-muted);
  font-size: var(--text-sm);
}

.preview-text h2 {
  margin-top: 4px;
  font-size: 21px;
}

.preview-text p {
  margin-top: var(--space-2);
}

.completeness-card {
  padding: 14px 20px 16px;
  border-top: 1px solid var(--color-line);
}

.completeness-head {
  display: flex;
  justify-content: space-between;
  margin-bottom: var(--space-2);
  font-weight: var(--weight-semibold);
}

.completeness-track {
  height: 6px;
  margin-bottom: 10px;
  overflow: hidden;
  border-radius: var(--radius-pill);
  background: var(--panel-soft);
}

.completeness-fill {
  height: 100%;
  border-radius: inherit;
  background: var(--color-ink);
  transition: width var(--duration-base) var(--ease-out);
}

.completeness-list {
  display: grid;
  gap: 4px;
  margin-top: 8px;
  color: var(--color-ink);
  font-size: var(--text-sm);
}

.completeness-list li {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.completeness-list li.done {
  color: var(--color-muted);
}

@media (max-width: 1120px) {
  .preview-panel {
    display: grid;
    grid-template-columns: 150px minmax(0, 1fr);
  }

  .preview-art {
    grid-row: span 2;
    aspect-ratio: auto;
    min-height: 120px;
  }
}

@media (max-width: 860px) {
  .preview-panel {
    grid-template-columns: 92px minmax(0, 1fr);
  }

  .preview-text {
    padding: 12px 16px;
  }

  .preview-text h2 {
    margin-top: 2px;
    font-size: var(--text-md);
  }

  .preview-text p {
    display: none;
  }

  .completeness-card {
    padding: 10px 16px 4px;
  }
}
</style>
