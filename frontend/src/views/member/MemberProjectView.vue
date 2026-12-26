<script setup>
/**
 * Satu proyek di panel anggota. Ketua mengubah isi lalu mengajukannya; kontributor, dan ketua
 * selama peninjauan, hanya membaca lewat pratinjau.
 */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppModal from '@/components/AppModal.vue'
import FormField from '@/components/FormField.vue'
import FormLock from '@/components/FormLock.vue'
import IconButton from '@/components/IconButton.vue'
import PreviewFrame from '@/components/PreviewFrame.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import UiState from '@/components/UiState.vue'
import ActionMenu from '@/components/admin/ActionMenu.vue'
import CollapseSection from '@/components/admin/CollapseSection.vue'
import EditorBar from '@/components/admin/EditorBar.vue'
import ProjectTabGallery from '@/components/admin/project-editor/ProjectTabGallery.vue'
import ProjectTabInfo from '@/components/admin/project-editor/ProjectTabInfo.vue'
import ProjectTabStory from '@/components/admin/project-editor/ProjectTabStory.vue'
import MyMembership from '@/components/member/MyMembership.vue'
import ProjectTeam from '@/components/member/ProjectTeam.vue'
import { apiFetch } from '@/composables/useApi'
import { useAuth } from '@/composables/useAuth'
import { setBreadcrumbLabel } from '@/composables/useBreadcrumb'
import { useFormState } from '@/composables/useFormState'
import { useLeaveGuard } from '@/composables/useLeaveGuard'
import { providePendingUploads } from '@/composables/usePendingUploads'
import { useSections } from '@/composables/useSections'
import { useToast } from '@/composables/useToast'
import { useTouch } from '@/composables/useTouch'
import { plainText } from '@/utils/richText'
import { isReturned, missingFields, projectState } from '@/utils/teamProject'

const props = defineProps({ id: { type: String, required: true } })

const SECTIONS = [
  { key: 'info', title: 'Informasi', component: ProjectTabInfo },
  { key: 'story', title: 'Cerita', component: ProjectTabStory },
  { key: 'gallery', title: 'Gambar', component: ProjectTabGallery },
]
const FIELD_SECTION = {
  body: 'story',
  highlights: 'story',
  stack: 'story',
  cover_media_id: 'gallery',
  gallery: 'gallery',
  contribution: 'team',
}

const router = useRouter()
const { toast } = useToast()
const { user } = useAuth()

const project = ref(null)
const categories = ref([])
const loadError = ref('')
const fieldErrors = ref({})
/** Pesan 409: isi di server lebih baru daripada yang dibuka di sini. */
const stale = ref('')
/** Ketua memilih melanjutkan perubahannya walau versi terbit sudah diubah admin. */
const rebase = ref(false)
const confirming = ref('')
const previewing = ref(false)
const frameKey = ref(0)
const phone = ref(useTouch() && window.innerWidth <= 860)

const isNew = computed(() => props.id === 'new')
const locked = computed(() => project.value?.review?.status === 'pending')
const editing = computed(() => isNew.value || (project.value?.is_lead && !locked.value))
const published = computed(() => project.value?.status === 'published')
const conflict = computed(() => Boolean(project.value?.conflict) && !rebase.value)

const { open, allOpen, reveal, toggleAll } = useSections(
  ['info', 'story', 'gallery', 'team'],
  ['info'],
)

const blank = () => ({
  title: '',
  summary: '',
  body: '',
  category_id: null,
  year: new Date().getFullYear(),
  client: '',
  tone: 'blue',
  coverMedia: null,
  gallery: [],
  highlights: [],
  stack: [],
})
const form = reactive(blank())
const contribution = ref('')

function payload() {
  return {
    title: form.title.trim(),
    summary: form.summary.trim() || null,
    body: form.body.trim() || null,
    category_id: form.category_id,
    year: form.year,
    client: form.client.trim() || null,
    tone: form.tone,
    cover_media_id: form.coverMedia?.id ?? null,
    gallery: form.gallery.map(({ media_id, caption }) => ({
      media_id,
      caption: caption.trim() || null,
    })),
    highlights: form.highlights,
    stack: form.stack,
  }
}

const savedContent = ref(JSON.stringify(payload()))
const savedContribution = ref('')
const contentDirty = computed(() => JSON.stringify(payload()) !== savedContent.value)
const contributionDirty = computed(() => contribution.value.trim() !== savedContribution.value)
const isDirty = computed(
  () => Boolean(editing.value) && (contentDirty.value || contributionDirty.value),
)
const { submitting: busy, isRunning, run: track, saveReason } = useFormState({ dirty: isDirty })
const { uploading } = providePendingUploads()
const { asking: askingLeave, answer: answerLeave } = useLeaveGuard(isDirty)

const missing = computed(() => missingFields({ ...form, contribution: contribution.value }))
const teammates = computed(
  () =>
    project.value?.members.filter(
      (m) => m.id !== project.value.lead?.id && m.status !== 'declined',
    ) ?? [],
)
const myContribution = computed(
  () => project.value?.members.find((m) => m.id === user.value?.member_id)?.contribution ?? '',
)
/** Alasan yang berlaku untuk semua tombol simpan, ajukan, dan pratinjau. */
const block = computed(() => {
  if (uploading.value) return 'Tunggu sampai gambar selesai diunggah.'
  return conflict.value ? 'Pilih dulu versi yang dipakai di pemberitahuan atas.' : ''
})
const saveBlock = computed(() => block.value || (rebase.value ? '' : saveReason.value))
const submitBlock = computed(() => {
  if (block.value) return block.value
  return !published.value || project.value.has_changes || contentDirty.value
    ? ''
    : 'Belum ada perubahan untuk diajukan.'
})
/** Pratinjau menyimpan dulu bila ada perubahan, jadi ikut terhalang. */
const previewBlock = computed(() => (!previewing.value && isDirty.value ? block.value : ''))

/** Pasang jawaban server sebagai isi terbaru halaman ini. */
function apply(data) {
  project.value = data
  rebase.value = false
  stale.value = ''
  setBreadcrumbLabel(data.title)
  Object.assign(form, {
    title: data.title ?? '',
    summary: data.summary ?? '',
    body: data.body ?? '',
    category_id: data.category_id,
    year: data.year,
    client: data.client ?? '',
    tone: data.tone ?? 'blue',
    coverMedia: data.cover
      ? { id: data.cover.id, url: data.cover.url, alt_text: data.cover.alt }
      : null,
    gallery: data.gallery.map(({ media_id, url, alt, caption }) => ({
      media_id,
      url,
      alt: alt ?? '',
      caption: caption ?? '',
    })),
    highlights: [...(data.highlights ?? [])],
    stack: [...(data.stack ?? [])],
  })
  savedContent.value = JSON.stringify(payload())
  const mine = data.members.find((m) => m.id === data.lead?.id)?.contribution ?? ''
  if (!contributionDirty.value) contribution.value = mine
  savedContribution.value = mine
  frameKey.value++
}

async function load() {
  loadError.value = ''
  fieldErrors.value = {}
  try {
    const [list, detail] = await Promise.all([
      apiFetch('/member/categories'),
      isNew.value ? null : apiFetch(`/member/team-projects/${props.id}`),
    ])
    categories.value = list.data
    if (detail) apply(detail.data)
  } catch (err) {
    loadError.value = err.message
  }
}
onMounted(load)
// Tombol kembali/maju browser bisa berpindah proyek tanpa memasang ulang halaman ini.
watch(
  () => props.id,
  (id) => {
    if (String(project.value?.id ?? 'new') === id) return
    project.value = null
    previewing.value = false
    Object.assign(form, blank())
    savedContent.value = JSON.stringify(payload())
    contribution.value = savedContribution.value = ''
    load()
  },
)

function errorFor(field) {
  return fieldErrors.value[field] || ''
}
const sectionOf = (field) => FIELD_SECTION[field.split('.')[0]] ?? 'info'
const invalidSections = computed(() => new Set(Object.keys(fieldErrors.value).map(sectionOf)))

function fail(err) {
  fieldErrors.value = err.fieldErrors ?? {}
  if (err.status === 422) reveal(...invalidSections.value)
  if (err.status === 409) stale.value = err.payload?.message || err.message
  else toast(err.message, { bad: true })
}

const versions = () => ({
  version: project.value.version,
  draft_version: project.value.draft_version,
})

/** Jalankan satu tindakan; galatnya ditampilkan di tempat. Mengembalikan true bila berhasil. */
async function run(name, action) {
  const ok = await track(name, async () => {
    fieldErrors.value = {}
    try {
      await action()
      return true
    } catch (err) {
      fail(err)
      return false
    }
  })
  return Boolean(ok)
}

async function persist() {
  const url = '/member/team-projects'
  if (isNew.value) {
    const body = { ...payload(), contribution: contribution.value.trim() || null }
    const { data } = await apiFetch(url, { method: 'POST', body })
    apply(data)
    await router.replace({ name: 'my-project', params: { id: String(data.id) } })
    return
  }
  if (contributionDirty.value) {
    const value = contribution.value.trim()
    await apiFetch(`/member/projects/${project.value.id}`, {
      method: 'PATCH',
      body: { contribution: value || null },
    })
    savedContribution.value = value
    const me = project.value.members.find((m) => m.id === project.value.lead?.id)
    if (me) me.contribution = value
  }
  if (contentDirty.value || rebase.value) {
    const body = { ...payload(), ...versions(), rebase: rebase.value }
    apply((await apiFetch(`${url}/${project.value.id}`, { method: 'PUT', body })).data)
  }
}

/** Tindakan tim tidak menyentuh isi, jadi isian yang belum disimpan tetap ada. */
function mergeTeam({ members, lead, next_lead }) {
  Object.assign(project.value, { members, lead, next_lead })
}

/** Judul cukup untuk menyimpan draf; isian lain baru wajib saat diajukan. */
function titled() {
  if (form.title.trim()) return true
  fieldErrors.value = { title: 'Judul proyek wajib diisi.' }
  reveal('info')
  return false
}

async function save() {
  // Lewat Enter di dalam form, alasannya tetap perlu disampaikan.
  if (saveBlock.value) return toast(saveBlock.value)
  if (titled() && (await run('save', persist)))
    toast(published.value ? 'Perubahan disimpan, belum diajukan' : 'Draf disimpan')
}

async function togglePreview() {
  if (previewing.value) {
    previewing.value = false
    return
  }
  if (isDirty.value || isNew.value) {
    if (block.value || !titled() || !(await run('preview', persist))) return
  }
  previewing.value = true
}

const base = () => `/member/team-projects/${project.value.id}`
const replaceWith = async (path, method, body) =>
  apply((await apiFetch(base() + path, { method, body })).data)

const CONFIRM = {
  submit: {
    title: 'Ajukan ke admin?',
    text: 'Isi proyek terkunci selama ditinjau. Kamu bisa menarik pengajuannya kapan saja.',
    button: 'Ajukan',
    done: 'Proyek diajukan',
    action: async () => {
      await persist()
      await replaceWith('/submission', 'POST', { kind: 'publish', ...versions() })
      previewing.value = false
    },
  },
  archive: {
    title: 'Minta proyek ditarik?',
    text: 'Proyek tetap tampil di situs sampai admin menyetujui penarikannya.',
    button: 'Minta tarik',
    done: 'Permintaan dikirim',
    action: () => replaceWith('/submission', 'POST', { kind: 'archive', ...versions() }),
  },
  discard: {
    title: 'Buang perubahan?',
    text: 'Isi kembali seperti versi terbit. Tindakan ini tidak bisa diurungkan.',
    button: 'Buang',
    danger: true,
    done: 'Perubahan dibuang',
    action: () => replaceWith('/changes', 'DELETE', versions()),
  },
  remove: {
    title: 'Hapus draf ini?',
    text: 'Draf hilang dari daftar proyekmu. Hanya admin yang bisa memulihkannya.',
    button: 'Hapus',
    danger: true,
    done: 'Draf dihapus',
    action: async () => {
      await apiFetch(base(), { method: 'DELETE' })
      savedContent.value = JSON.stringify(payload())
      savedContribution.value = contribution.value.trim()
      await router.push({ name: 'my-projects' })
    },
  },
}
const dialog = computed(() => CONFIRM[confirming.value])

function ask(kind) {
  if (kind === 'submit') {
    if (!titled()) return
    if (missing.value.length) {
      reveal('info', 'story', 'team')
      toast(`Lengkapi dulu: ${missing.value.join(', ')}`, { bad: true })
      return
    }
  }
  confirming.value = kind
}

async function confirm() {
  const { action, done } = dialog.value
  const ok = await run(confirming.value, action)
  confirming.value = ''
  if (ok) toast(done)
}

async function withdraw() {
  if (await run('withdraw', () => replaceWith('/submission', 'DELETE'))) toast('Pengajuan ditarik')
}

const join = (...parts) => parts.filter(Boolean).join(' · ') || 'Belum diisi'
const summaries = computed(() => ({
  info: join(
    form.title.trim(),
    categories.value.find((c) => c.id === form.category_id)?.name,
    form.year,
  ),
  story: join(plainText(form.body).slice(0, 80), form.stack.join(', ')),
  gallery: join(
    form.coverMedia && 'Sampul terpasang',
    form.gallery.length && `${form.gallery.length} gambar galeri`,
  ),
  team: join(
    contribution.value.trim(),
    teammates.value.length && `${teammates.value.length} kontributor lain`,
  ),
}))
</script>

<template>
  <section class="page">
    <EditorBar
      :title="isNew ? form.title || 'Proyek baru' : project?.title || 'Proyek'"
      :back="{ name: 'my-projects' }"
      back-label="Kembali ke proyek saya"
    >
      <template #status>
        <StatusBadge v-if="project" kind="project" :status="projectState(project)" />
        <span v-if="isDirty">{{ project ? ' · ' : '' }}Belum disimpan</span>
      </template>
      <template v-if="editing && !loadError">
        <ActionMenu v-if="project" label="Aksi lain" :disabled="busy">
          <RouterLink
            v-if="published"
            :to="{ name: 'project-detail', params: { slug: project.slug } }"
          >
            <AppIcon name="arrowUR" :size="18" />Lihat di situs
          </RouterLink>
          <button v-if="published" type="button" @click="ask('archive')">
            <AppIcon name="archive" :size="18" />Minta ditarik dari situs
          </button>
          <button v-if="project.has_changes" type="button" class="danger" @click="ask('discard')">
            <AppIcon name="trash" :size="18" />Buang perubahan
          </button>
          <button
            v-if="project.status === 'draft' && !project.published"
            type="button"
            class="danger"
            @click="ask('remove')"
          >
            <AppIcon name="trash" :size="18" />Hapus draf
          </button>
        </ActionMenu>
        <IconButton
          :icon="previewing ? 'edit' : 'eye'"
          :size="20"
          :label="previewing ? 'Kembali mengubah' : 'Pratinjau'"
          :title="previewing ? 'Kembali mengubah' : 'Pratinjau'"
          :aria-pressed="previewing"
          :loading="isRunning('preview')"
          :disabled="busy || Boolean(previewBlock)"
          :disabled-reason="previewBlock"
          @click="togglePreview"
        />
        <AppButton
          variant="soft"
          :loading="isRunning('save')"
          :disabled="busy || Boolean(saveBlock)"
          :disabled-reason="saveBlock"
          @click="save"
        >
          Simpan
        </AppButton>
        <AppButton
          icon="send"
          :disabled="busy || Boolean(submitBlock)"
          :disabled-reason="submitBlock"
          @click="ask('submit')"
        >
          Ajukan
        </AppButton>
      </template>
      <AppButton
        v-else-if="project?.is_lead && locked"
        variant="soft"
        :loading="isRunning('withdraw')"
        @click="withdraw"
      >
        Tarik pengajuan
      </AppButton>
    </EditorBar>

    <UiState
      :loading="!loadError && !categories.length && !project"
      :error="loadError"
      :rows="4"
      error-title="Gagal memuat proyek"
      @retry="load"
    >
      <div v-if="stale" class="notice danger" role="alert">
        <span>{{ stale }}</span>
        <AppButton
          size="sm"
          variant="soft"
          :loading="isRunning('reload')"
          :disabled="busy"
          @click="run('reload', load)"
          >Muat ulang</AppButton
        >
      </div>
      <div v-else-if="project && editing && conflict" class="notice danger" role="alert">
        <span>Admin mengubah versi terbit setelah perubahanmu dibuat.</span>
        <span>
          <AppButton size="sm" variant="ghost" :disabled="busy" @click="ask('discard')"
            >Pakai versi admin</AppButton
          >
          <AppButton size="sm" variant="soft" :disabled="busy" @click="rebase = true"
            >Pakai perubahanku</AppButton
          >
        </span>
      </div>
      <p v-if="locked" class="notice" role="status">
        {{
          project.review.kind === 'archive'
            ? 'Permintaan penarikan sedang ditinjau admin.'
            : 'Sedang ditinjau admin. Isinya terkunci sampai ada keputusan.'
        }}
      </p>
      <div v-else-if="project?.is_lead && isReturned(project)" class="notice returned">
        <span>
          <b>Catatan admin</b>
          <span class="note">{{ project.review.note }}</span>
        </span>
      </div>
      <p v-else-if="published && project.has_changes && project.is_lead" class="notice">
        Situs masih menampilkan versi lama sampai perubahan ini disetujui.
      </p>
      <MyMembership
        v-if="project && !project.is_lead"
        :project="project"
        :contribution="myContribution"
        @changed="load"
        @left="router.push({ name: 'my-projects' })"
      />

      <template v-if="project && (previewing || !editing)">
        <div class="sizes">
          <div class="filters" role="group" aria-label="Ukuran layar">
            <button
              type="button"
              :class="{ on: !phone }"
              :aria-pressed="!phone"
              @click="phone = false"
            >
              Desktop
            </button>
            <button
              type="button"
              :class="{ on: phone }"
              :aria-pressed="phone"
              @click="phone = true"
            >
              HP
            </button>
          </div>
        </div>
        <PreviewFrame
          :key="frameKey"
          title="Pratinjau proyek"
          :src="`/member/projects/${project.id}/frame`"
          :phone="phone"
        />
        <section
          v-if="project.is_lead && locked"
          class="leaf team-leaf"
          aria-labelledby="team-title"
        >
          <header class="leaf-head"><h2 id="team-title">Tim</h2></header>
          <ProjectTeam :project="project" @updated="mergeTeam" />
        </section>
      </template>

      <div v-else class="editor">
        <form novalidate @submit.prevent="save">
          <div class="editor-tools">
            <span>4 bagian</span>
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
              <FormLock :locked="busy">
                <component
                  :is="section.component"
                  :model-value="form"
                  v-bind="
                    section.key === 'info'
                      ? { categories, personal: true }
                      : section.key === 'gallery'
                        ? { endpoint: '/member/media' }
                        : { personal: true }
                  "
                  :error-for="errorFor"
                  @update:model-value="Object.assign(form, $event)"
                />
              </FormLock>
            </CollapseSection>
            <CollapseSection
              v-model:open="open.team"
              title="Tim"
              :summary="summaries.team"
              :invalid="invalidSections.has('team')"
            >
              <FormLock :locked="busy">
                <FormField
                  v-slot="{ id: fieldId, invalid, describedBy }"
                  label="Kontribusi saya"
                  :error="errorFor('contribution')"
                >
                  <input
                    :id="fieldId"
                    v-model="contribution"
                    class="inp"
                    maxlength="100"
                    placeholder="Contoh: Frontend dan integrasi API"
                    :aria-invalid="invalid"
                    :aria-describedby="describedBy"
                  />
                </FormField>
                <ProjectTeam v-if="project" :project="project" class="team" @updated="mergeTeam" />
                <p v-else class="team-hint">Simpan draf dulu untuk mengundang anggota lain.</p>
              </FormLock>
            </CollapseSection>
          </div>
        </form>

        <aside class="editor-side" aria-labelledby="ready-title">
          <div class="leaf ready">
            <h2 id="ready-title">
              {{ missing.length ? 'Belum bisa diajukan' : 'Siap diajukan' }}
            </h2>
            <template v-if="missing.length">
              <p>Lengkapi isian ini dulu:</p>
              <ul class="plain-list">
                <li v-for="label in missing" :key="label">{{ label }}</li>
              </ul>
            </template>
            <p v-else>Admin meninjau isinya sebelum tampil di situs.</p>
          </div>
        </aside>
      </div>
    </UiState>

    <AppModal :open="Boolean(dialog)" :title="dialog?.title" :busy="busy" @close="confirming = ''">
      <p class="sb2">{{ dialog?.text }}</p>
      <template #footer>
        <AppButton variant="ghost" :disabled="busy" @click="confirming = ''">Batal</AppButton>
        <AppButton
          :variant="dialog?.danger ? 'danger' : 'primary'"
          :loading="busy"
          @click="confirm"
        >
          {{ dialog?.button }}
        </AppButton>
      </template>
    </AppModal>
    <AppModal :open="askingLeave" title="Perubahan belum disimpan" @close="answerLeave(false)">
      <p class="sb2">Perubahan pada proyek ini akan hilang. Tinggalkan halaman?</p>
      <template #footer>
        <AppButton variant="ghost" @click="answerLeave(false)">Tetap di halaman</AppButton>
        <AppButton variant="danger" @click="answerLeave(true)">Tinggalkan</AppButton>
      </template>
    </AppModal>
  </section>
</template>

<style scoped>
.editor-bar :deep(.chip) {
  font-size: inherit;
}

.returned {
  background: var(--panel-soft);
}

.note {
  display: block;
  font-weight: var(--weight-medium);
  overflow-wrap: anywhere;
  white-space: pre-line;
}

.sizes {
  margin-bottom: var(--space-3);
}

.team {
  margin-top: var(--space-4);
}

.team-hint {
  margin-top: var(--space-3);
  color: var(--color-muted);
  font-size: var(--text-sm);
}

.team-leaf {
  margin-top: var(--space-4);
  padding: 0 22px 22px;
}

.team-leaf > .leaf-head {
  padding-inline: 0;
}

.ready {
  padding: 18px 20px 20px;
}

.ready h2 {
  font-size: var(--text-md);
  font-weight: 700;
}

.ready p {
  margin-top: 4px;
  color: var(--color-muted);
  font-size: var(--text-sm);
}

.ready ul {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}

.ready li {
  padding: 4px 10px;
  border-radius: var(--radius-pill);
  background: var(--panel-soft);
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
}
</style>
