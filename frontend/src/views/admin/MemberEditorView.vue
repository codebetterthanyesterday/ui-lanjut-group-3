<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import MemberAccess from '@/components/admin/MemberAccess.vue'
import { apiFetch } from '@/composables/useApi'
import AppButton from '@/components/AppButton.vue'
import BaseButton from '@/components/BaseButton.vue'
import AppModal from '@/components/AppModal.vue'
import ChipInput from '@/components/ChipInput.vue'
import FormField from '@/components/FormField.vue'
import FormLock from '@/components/FormLock.vue'
import IconButton from '@/components/IconButton.vue'
import ImageUploader from '@/components/ImageUploader.vue'
import LogoField from '@/components/admin/LogoField.vue'
import MemberAvatar from '@/components/MemberAvatar.vue'
import CollapseSection from '@/components/admin/CollapseSection.vue'
import EditorBar from '@/components/admin/EditorBar.vue'
import ActionMenu from '@/components/admin/ActionMenu.vue'
import AppIcon from '@/components/AppIcon.vue'
import RepeaterField from '@/components/RepeaterField.vue'
import RichTextEditor from '@/components/RichTextEditor.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import UiState from '@/components/UiState.vue'
import { setBreadcrumbLabel, resetBreadcrumbLabel } from '@/composables/useBreadcrumb'
import { useFormState } from '@/composables/useFormState'
import { MEMBER_ROLES, MEMBER_TONES, useMembers } from '@/composables/useMembers'
import { providePendingUploads } from '@/composables/usePendingUploads'
import { useSections } from '@/composables/useSections'
import { useToast } from '@/composables/useToast'
import { plainText } from '@/utils/richText'

const props = defineProps({
  personal: { type: Boolean, default: false },
  id: { type: String, default: null },
})

const router = useRouter()
const { toast } = useToast()

const {
  currentMember,
  loadingDetail,
  detailError,
  saveError,
  fieldErrors,
  fetchAdminMember,
  createMember,
  updateMember,
} = useMembers(props.personal)

const isNew = computed(() => !props.id)

let seq = 0
const nextKey = () => `exp-${++seq}`

function blankExperience() {
  return { _key: nextKey(), period: '', title: '', org: '', description: '', logo: null }
}

const form = reactive({
  name: '',
  slug: '',
  role_key: 'frontend',
  role: 'Frontend Developer',
  tone: 'blue',
  city: '',
  email: '',
  bio: '',
  about: '',
  is_available: true,
  skills: [],
  socials: { github: '', linkedin: '', instagram: '', website: '' },
  experiences: [],
  // Foto dari pustaka Media (E10-02): { id, url, alt_text } seperti ImageUploader, atau null.
  photo: null,
  cv_media_id: null,
})

const localErrors = ref({})
const initialSnapshot = ref('')
const leaveModalOpen = ref(false)
const pendingDestination = ref(null)
const bypassLeaveGuard = ref(false)

function serializeForm() {
  return JSON.stringify({
    name: form.name,
    slug: form.slug,
    role_key: form.role_key,
    role: form.role,
    tone: form.tone,
    city: form.city,
    email: form.email,
    bio: form.bio,
    about: form.about,
    is_available: form.is_available,
    skills: form.skills,
    socials: form.socials,
    cv_media_id: form.cv_media_id,
    photo: form.photo?.id ?? null,
    experiences: form.experiences.map(({ period, title, org, description, logo }) => ({
      period,
      title,
      org,
      description,
      logo: logo?.id ?? null,
    })),
  })
}

const isDirty = computed(
  () => initialSnapshot.value !== '' && serializeForm() !== initialSnapshot.value,
)

const { submitting, isRunning, run, saveReason } = useFormState({ dirty: isDirty })
const { uploading } = providePendingUploads()

function hydrateForm(data) {
  form.cv_media_id = data?.cv_media_id ?? null
  form.name = data?.name ?? ''
  form.slug = data?.slug ?? ''
  form.role_key = data?.role_key ?? 'frontend'
  form.role = data?.role ?? 'Frontend Developer'
  form.tone = data?.tone ?? 'blue'
  form.city = data?.city ?? ''
  form.email = data?.email ?? ''
  form.bio = data?.bio ?? ''
  form.about = data?.about ?? ''
  form.is_available = data?.available ?? true
  form.skills = Array.isArray(data?.skills)
    ? data.skills.map((s) => ({
        name: typeof s === 'string' ? s : String(s?.name ?? s?.[0] ?? ''),
        level: Number(s?.level ?? s?.[1] ?? 80),
      }))
    : []
  form.socials = {
    github: data?.socials?.github ?? '',
    linkedin: data?.socials?.linkedin ?? '',
    instagram: data?.socials?.instagram ?? '',
    website: data?.socials?.website ?? '',
  }
  form.photo = data?.photo_media_id
    ? {
        id: data.photo_media_id,
        url: data.photo?.url ?? '',
        alt_text: data.photo?.alt ?? data.name ?? '',
      }
    : null
  form.experiences = Array.isArray(data?.experiences)
    ? data.experiences.map((e) => ({
        _key: nextKey(),
        period: e?.period ?? '',
        title: e?.title ?? '',
        org: e?.org ?? '',
        description: e?.description ?? '',
        // Logo organisasi (E10-06) dari Media.
        logo: e?.logo
          ? { id: e.logo_media_id ?? e.logo.id, url: e.logo.url, alt: e.logo.alt ?? '' }
          : null,
      }))
    : []
  localErrors.value = {}
  initialSnapshot.value = serializeForm()
}

async function load() {
  if (isNew.value) {
    resetBreadcrumbLabel()
    hydrateForm(null)
    return
  }

  const payload = await fetchAdminMember(props.id)
  if (props.personal && payload?.data) {
    const d = payload.data
    versions.value = { version: d.version, draft_version: d.draft_version }
    conflict.value = d.conflict
    hasDraft.value = Boolean(d.has_draft)
    status.value = d.has_draft ? 'Draf tersimpan' : 'Profil terbit'
    void loadPdfs()
  }
  if (payload?.data) {
    hydrateForm(payload.data)
    setBreadcrumbLabel(payload.data.name)
  }
}

watch(
  () => form.role_key,
  (nextKeyVal, prevKeyVal) => {
    // Isi dari server bukan pilihan pengguna, jadi perannya tidak ikut diganti.
    if (!isDirty.value) return
    const prevDefault = MEMBER_ROLES.find((r) => r.value === prevKeyVal)?.defaultRole
    const nextDefault = MEMBER_ROLES.find((r) => r.value === nextKeyVal)?.defaultRole
    if (nextDefault && (!form.role.trim() || form.role === prevDefault)) {
      form.role = nextDefault
    }
  },
)

watch(() => props.id, load)

function mergedErrors() {
  return { ...fieldErrors.value, ...localErrors.value }
}

function errorFor(key) {
  return mergedErrors()[key] || ''
}

// Galat pengalaman bernomor urut saat diperiksa. Urutan itu dicatat supaya galatnya tetap
// menempel pada pengalaman yang sama setelah baris digeser atau dihapus.
const checkedRows = ref([])
const checkedIndex = (item) => checkedRows.value.indexOf(item._key)
const rowError = (item, field) => errorFor(`experiences.${checkedIndex(item)}.${field}`)
function isRemovedRow(key) {
  const row = key.match(/^experiences\.(\d+)\./)?.[1]
  return row && !form.experiences.some((item) => item._key === checkedRows.value[row])
}

// ---- Bagian buka-tutup ----
const SECTION_OF = {
  photo_media_id: 'look',
  tone: 'look',
  is_available: 'look',
  cv_media_id: 'look',
  bio: 'story',
  about: 'story',
  skills: 'skills',
  experiences: 'experiences',
  socials: 'socials',
}
const { open, allOpen, reveal, toggleAll } = useSections(
  ['identity', 'look', 'story', 'skills', 'experiences', 'socials'],
  ['identity'],
)
const invalidSections = computed(
  () =>
    new Set(
      Object.entries(mergedErrors())
        .filter(([key, message]) => message && !isRemovedRow(key))
        .map(([key]) => SECTION_OF[key.split('.')[0]] ?? 'identity'),
    ),
)
const hasErrorIn = (prefix) =>
  Object.entries(mergedErrors()).some(([key, message]) => message && key.startsWith(prefix))

const names = (list) =>
  list.length > 3 ? `${list.slice(0, 3).join(', ')} +${list.length - 3}` : list.join(', ')

/** Ringkasan isi tiap bagian saat tertutup. */
const summaries = computed(() => ({
  identity: [form.role, form.city].filter((part) => part.trim()).join(' · '),
  look: [
    form.photo ? 'Foto terpasang' : 'Tanpa foto',
    `Pita ${MEMBER_TONES.find((tone) => tone.value === form.tone)?.label ?? ''}`,
    form.is_available ? 'Menerima proyek' : 'Sibuk',
  ].join(' · '),
  story: form.bio.trim() || plainText(form.about) || 'Belum diisi',
  skills: names(form.skills.map((skill) => skill.name)) || 'Belum diisi',
  experiences:
    names(form.experiences.map((item) => item.title || 'Tanpa jabatan')) || 'Belum diisi',
  socials:
    names(
      [
        ['github', 'GitHub'],
        ['linkedin', 'LinkedIn'],
        ['instagram', 'Instagram'],
        ['website', 'Situs web'],
      ]
        .filter(([key]) => form.socials[key]?.trim())
        .map(([, label]) => label),
    ) || 'Belum diisi',
}))

function validateLocal() {
  const errs = {}
  if (!form.name.trim()) errs.name = 'Nama wajib diisi.'
  if (!form.role.trim()) errs.role = 'Peran wajib diisi.'
  if (!form.role_key) errs.role_key = 'Kelompok peran wajib diisi.'
  if (!form.tone) errs.tone = 'Warna pita wajib diisi.'

  form.experiences.forEach((exp, i) => {
    if (!String(exp.period ?? '').trim()) errs[`experiences.${i}.period`] = 'Periode wajib diisi.'
    if (!String(exp.title ?? '').trim()) errs[`experiences.${i}.title`] = 'Jabatan wajib diisi.'
    if (!String(exp.org ?? '').trim()) errs[`experiences.${i}.org`] = 'Organisasi wajib diisi.'
  })

  checkedRows.value = form.experiences.map((exp) => exp._key)
  localErrors.value = errs
  reveal(...invalidSections.value)
  return Object.keys(errs).length === 0
}

function buildPayload() {
  const socials = {}
  for (const key of ['github', 'linkedin', 'instagram', 'website']) {
    const val = form.socials[key]?.trim()
    if (val) socials[key] = val
  }

  return {
    name: form.name.trim(),
    slug: form.slug.trim() || null,
    role_key: form.role_key,
    role: form.role.trim(),
    tone: form.tone,
    city: form.city.trim() || null,
    email: form.email.trim() || null,
    bio: form.bio.trim() || null,
    about: form.about.trim() || null,
    is_available: Boolean(form.is_available),
    skills: form.skills.map((s) => ({
      name: String(s.name).trim(),
      level: Math.max(0, Math.min(100, Math.round(Number(s.level) || 0))),
    })),
    socials,
    photo_media_id: form.photo?.id ?? null,
    experiences: form.experiences.map((e) => ({
      period: String(e.period).trim(),
      title: String(e.title).trim(),
      org: String(e.org).trim(),
      description: String(e.description ?? '').trim() || null,
      logo_media_id: e.logo?.id ?? null,
    })),
  }
}

const versions = ref({}),
  conflict = ref(false),
  status = ref(''),
  autosaving = ref(false),
  hasDraft = ref(false),
  pdfs = ref([])
const endpoint = props.personal ? '/member/media' : '/admin/media'
async function loadPdfs() {
  if (!props.personal) return
  try {
    pdfs.value = (await apiFetch('/member/media', { query: { type: 'pdf', per_page: 100 } })).data
  } catch {
    toast('Daftar CV gagal dimuat', { bad: true })
  }
}
let timer
function schedule() {
  clearTimeout(timer)
  if (props.personal && isDirty.value && !conflict.value && !submitting.value)
    timer = setTimeout(() => autosave(), 1200)
}
watch(serializeForm, schedule)
onBeforeUnmount(() => clearTimeout(timer))
/** Simpan otomatis tidak mengunci apa pun; aksi yang ditekan pengguna menunggunya selesai. */
let pendingAutosave = null
async function autosave() {
  if (pendingAutosave) return
  const before = serializeForm()
  autosaving.value = true
  pendingAutosave = sendDraft('auto')
  await pendingAutosave
  pendingAutosave = null
  autosaving.value = false
  // Diketik lagi selagi menyimpan; yang gagal tidak diulang terus tanpa perubahan baru.
  if (before !== serializeForm()) schedule()
}
function saveDraft(action) {
  return run(action, async () => {
    clearTimeout(timer)
    await pendingAutosave
    await sendDraft(action)
  })
}
async function sendDraft(action) {
  if (action === 'discard' && !window.confirm('Buang draf ini dan muat profil terbit?')) return
  if (action !== 'discard' && !validateLocal()) {
    status.value = 'Lengkapi isian untuk menyimpan draf'
    return
  }
  if (
    conflict.value &&
    action !== 'discard' &&
    !window.confirm(
      'Profil terbit sudah berubah. Gunakan isi draf ini untuk menggantikan versi terbaru saat diterbitkan?',
    )
  )
    return
  const snapshot = serializeForm()
  try {
    if (action === 'discard') {
      await apiFetch('/member/profile', { method: 'DELETE', body: versions.value })
      await load()
      return
    }
    const result = await apiFetch('/member/profile', {
      method: 'PUT',
      body: {
        ...versions.value,
        profile: { ...buildPayload(), cv_media_id: form.cv_media_id },
        rebase: conflict.value,
      },
    })
    versions.value.draft_version = result.draft_version
    conflict.value = false
    hasDraft.value = true
    initialSnapshot.value = snapshot
    status.value = 'Draf tersimpan'
    if (isDirty.value) return
    if (action === 'publish') {
      const published = await apiFetch('/member/profile/publish', {
        method: 'POST',
        body: versions.value,
      })
      toast('Profil diterbitkan')
      if (isDirty.value) {
        status.value = 'Profil terbit. Salin perubahan terakhir sebelum memuat ulang.'
        conflict.value = true
      } else await router.push('/team/' + published.slug)
    } else if (action === 'preview') await router.push('/member/preview')
  } catch (e) {
    status.value = e.payload?.message || e.message
    localErrors.value = e.fieldErrors || {}
    reveal(...invalidSections.value)
    if (e.status === 409) conflict.value = true
  }
}

const uploadReason = computed(() =>
  uploading.value ? 'Tunggu sampai gambar selesai diunggah.' : '',
)
/** Anggota baru tetap bisa ditekan supaya isian yang kurang ditunjukkan. */
const saveBlock = computed(() => {
  if (uploadReason.value) return uploadReason.value
  if (isNew.value || conflict.value) return ''
  return !isDirty.value && hasDraft.value
    ? 'Semua perubahan sudah tersimpan di draf.'
    : saveReason.value
})
const publishBlock = computed(() => {
  if (uploadReason.value) return uploadReason.value
  return isDirty.value || hasDraft.value || conflict.value
    ? ''
    : 'Belum ada perubahan untuk diterbitkan.'
})
const discardBlock = computed(() =>
  isDirty.value || hasDraft.value ? '' : 'Belum ada draf untuk dibuang.',
)

function submit() {
  // Lewat Enter di dalam form, tombolnya tidak ikut tertekan sehingga alasannya disampaikan di sini.
  if (saveBlock.value) return toast(saveBlock.value)
  return props.personal ? saveDraft('manual') : run('save', saveMember)
}

async function saveMember() {
  localErrors.value = {}
  if (!validateLocal()) {
    toast('Periksa kembali isian yang ditandai.', { bad: true })
    return
  }

  const payload = buildPayload()
  if (currentMember.value?.version) payload.version = currentMember.value.version
  const saved = isNew.value ? await createMember(payload) : await updateMember(props.id, payload)

  if (!saved) {
    reveal(...invalidSections.value)
    toast(saveError.value?.message || 'Gagal menyimpan profil anggota.', { bad: true })
    return
  }

  bypassLeaveGuard.value = true
  initialSnapshot.value = serializeForm()
  toast(isNew.value ? `${saved.name} ditambahkan ke tim` : `Profil ${saved.name} disimpan`)
  await router.push({ name: 'admin-members' })
}

const previewMember = computed(() => ({
  id: props.id ?? 'preview',
  slug: form.slug || 'preview',
  name: form.name.trim() || 'Anggota Baru',
  role: form.role.trim() || 'Peran Anggota',
  tone: form.tone,
  available: form.is_available,
  photo: form.photo?.url ? { url: form.photo.url, alt: form.photo.alt_text || form.name } : null,
}))

let removeNavGuard = null

function confirmLeave() {
  const dest = pendingDestination.value
  leaveModalOpen.value = false
  pendingDestination.value = null
  bypassLeaveGuard.value = true
  if (dest) router.push(dest)
}

const showEditState = computed(
  () => !isNew.value && (loadingDetail.value || !currentMember.value || Boolean(detailError.value)),
)

onMounted(() => {
  load()
  removeNavGuard = router.beforeEach((to) => {
    if (bypassLeaveGuard.value || !isDirty.value) return true
    if (to.fullPath === router.currentRoute.value.fullPath) return true
    pendingDestination.value = to.fullPath
    leaveModalOpen.value = true
    return false
  })
})

onBeforeUnmount(() => {
  removeNavGuard?.()
  resetBreadcrumbLabel()
})
</script>

<template>
  <section class="page">
    <EditorBar
      :title="personal ? 'Profil saya' : isNew ? 'Anggota baru' : form.name || 'Ubah anggota'"
      :back="personal ? '/member' : { name: 'admin-members' }"
      :back-label="personal ? 'Kembali ke ikhtisar' : 'Kembali ke daftar anggota'"
    >
      <template #status>
        <span v-if="personal" role="status">{{
          submitting || autosaving ? 'Menyimpan…' : status
        }}</span>
        <span v-else>{{
          isDirty ? 'Belum disimpan' : isNew ? 'Belum ada isian' : 'Tersimpan'
        }}</span>
      </template>
      <template v-if="personal">
        <ActionMenu
          label="Aksi lain"
          :busy="isRunning('discard')"
          :disabled="submitting || showEditState"
        >
          <BaseButton
            class="danger"
            :disabled="Boolean(discardBlock)"
            :disabled-reason="discardBlock"
            @click="saveDraft('discard')"
          >
            <AppIcon name="trash" :size="18" />Buang draf
          </BaseButton>
        </ActionMenu>
        <IconButton
          icon="eye"
          label="Pratinjau"
          title="Pratinjau"
          :size="20"
          :loading="isRunning('preview')"
          :disabled="submitting || showEditState || uploading"
          :disabled-reason="uploadReason"
          @click="saveDraft('preview')"
        />
        <AppButton
          variant="soft"
          :loading="isRunning('manual')"
          :disabled="submitting || showEditState || Boolean(saveBlock)"
          :disabled-reason="showEditState ? '' : saveBlock"
          @click="submit"
          >Simpan draf</AppButton
        >
        <AppButton
          :loading="isRunning('publish')"
          :disabled="submitting || showEditState || Boolean(publishBlock)"
          :disabled-reason="showEditState ? '' : publishBlock"
          @click="saveDraft('publish')"
          >Terbitkan</AppButton
        >
      </template>
      <AppButton
        v-else
        icon="check"
        :loading="isRunning('save')"
        :disabled="showEditState || Boolean(saveBlock)"
        :disabled-reason="showEditState ? '' : saveBlock"
        @click="submit"
      >
        {{ isNew ? 'Simpan anggota' : 'Simpan perubahan' }}
      </AppButton>
    </EditorBar>

    <UiState
      v-if="showEditState"
      :loading="loadingDetail || (!currentMember && !detailError)"
      :error="detailError"
      :rows="4"
      error-title="Gagal memuat data anggota"
      @retry="load"
    />

    <template v-else>
      <p v-if="saveError && saveError.status !== 422" class="notice danger" role="alert">
        {{ saveError.message }}
      </p>
      <p v-if="conflict" class="notice" role="alert">
        Profil telah berubah. Muat ulang dan tinjau versi terbaru sebelum menerbitkan.
      </p>

      <div class="editor">
        <div>
          <div class="editor-tools">
            <span>{{ personal || isNew ? 6 : 7 }} bagian</span>
            <button type="button" class="text-button" @click="toggleAll">
              {{ allOpen ? 'Ciutkan semua' : 'Buka semua' }}
            </button>
          </div>
          <div class="leaf">
            <form class="form" novalidate @submit.prevent="submit">
              <FormLock :locked="submitting">
                <CollapseSection
                  v-model:open="open.identity"
                  title="Identitas"
                  :summary="summaries.identity"
                  :invalid="invalidSections.has('identity')"
                >
                  <div class="f2">
                    <FormField label="Nama lengkap" required :error="errorFor('name')">
                      <template #default="{ id: fid, invalid, describedBy }">
                        <input
                          :id="fid"
                          v-model="form.name"
                          class="inp"
                          placeholder="Contoh: Junhaikal"
                          maxlength="100"
                          :aria-invalid="invalid"
                          :aria-describedby="describedBy"
                        />
                      </template>
                    </FormField>

                    <FormField
                      label="Slug URL"
                      optional
                      hint="otomatis dari nama"
                      :error="errorFor('slug')"
                    >
                      <template #default="{ id: fid, invalid, describedBy }">
                        <input
                          :id="fid"
                          v-model="form.slug"
                          class="inp"
                          placeholder="junhaikal"
                          maxlength="100"
                          :aria-invalid="invalid"
                          :aria-describedby="describedBy"
                        />
                      </template>
                    </FormField>
                  </div>

                  <div class="f2">
                    <FormField label="Kelompok peran" required :error="errorFor('role_key')">
                      <template #default="{ id: fid, invalid, describedBy }">
                        <select
                          :id="fid"
                          v-model="form.role_key"
                          class="inp"
                          :aria-invalid="invalid"
                          :aria-describedby="describedBy"
                        >
                          <option v-for="r in MEMBER_ROLES" :key="r.value" :value="r.value">
                            {{ r.label }}
                          </option>
                        </select>
                      </template>
                    </FormField>

                    <FormField label="Judul peran" required :error="errorFor('role')">
                      <template #default="{ id: fid, invalid, describedBy }">
                        <input
                          :id="fid"
                          v-model="form.role"
                          class="inp"
                          placeholder="Backend Developer"
                          maxlength="100"
                          :aria-invalid="invalid"
                          :aria-describedby="describedBy"
                        />
                      </template>
                    </FormField>
                  </div>

                  <div class="f2">
                    <FormField label="Kota" optional :error="errorFor('city')">
                      <template #default="{ id: fid, invalid, describedBy }">
                        <input
                          :id="fid"
                          v-model="form.city"
                          class="inp"
                          placeholder="Bandung"
                          maxlength="100"
                          :aria-invalid="invalid"
                          :aria-describedby="describedBy"
                        />
                      </template>
                    </FormField>

                    <FormField label="Email" optional :error="errorFor('email')">
                      <template #default="{ id: fid, invalid, describedBy }">
                        <input
                          :id="fid"
                          v-model="form.email"
                          type="email"
                          class="inp"
                          placeholder="nama@3s-studio.test"
                          maxlength="255"
                          :aria-invalid="invalid"
                          :aria-describedby="describedBy"
                        />
                      </template>
                    </FormField>
                  </div>
                </CollapseSection>
                <CollapseSection
                  v-model:open="open.look"
                  title="Tampilan"
                  :summary="summaries.look"
                  :invalid="invalidSections.has('look')"
                >
                  <ImageUploader
                    :endpoint="endpoint"
                    v-model="form.photo"
                    label="Foto anggota"
                    :ratio="1"
                    :error="errorFor('photo_media_id')"
                  />
                  <div v-if="personal" class="f2">
                    <FormField v-slot="{ id: fid }" label="CV publik">
                      <select :id="fid" v-model="form.cv_media_id" class="inp">
                        <option :value="null">Tanpa CV</option>
                        <option v-for="f in pdfs" :key="f.id" :value="f.id">
                          {{ f.original_name }}
                        </option>
                      </select>
                    </FormField>
                  </div>
                  <RouterLink v-if="personal" to="/member/media" class="media-link">
                    Kelola berkas di Media
                  </RouterLink>
                  <div class="field">
                    <span class="lbl">Warna pita</span>
                    <div class="choice" role="radiogroup" aria-label="Warna pita">
                      <button
                        v-for="t in MEMBER_TONES"
                        :key="t.value"
                        type="button"
                        role="radio"
                        :aria-checked="form.tone === t.value"
                        :class="{ on: form.tone === t.value }"
                        @click="form.tone = t.value"
                      >
                        <i class="swatch" :class="t.value" aria-hidden="true"></i>
                        {{ t.label }}
                      </button>
                    </div>
                  </div>
                  <div class="switch-line">
                    <button
                      type="button"
                      class="switch"
                      role="switch"
                      :aria-checked="form.is_available"
                      aria-label="Status ketersediaan menerima proyek"
                      @click="form.is_available = !form.is_available"
                    ></button>
                    {{ form.is_available ? 'Menerima proyek' : 'Sedang sibuk' }}
                  </div>
                </CollapseSection>
                <CollapseSection
                  v-model:open="open.story"
                  title="Cerita"
                  :summary="summaries.story"
                  :invalid="invalidSections.has('story')"
                >
                  <FormField
                    label="Bio singkat"
                    optional
                    hint="maks. 255 karakter"
                    :error="errorFor('bio')"
                  >
                    <template #default="{ id: fid, invalid, describedBy }">
                      <input
                        :id="fid"
                        v-model="form.bio"
                        class="inp"
                        placeholder="Satu kalimat ringkas tentang keahlianmu"
                        maxlength="255"
                        :aria-invalid="invalid"
                        :aria-describedby="describedBy"
                      />
                    </template>
                  </FormField>

                  <FormField label="Tentang" optional :error="errorFor('about')">
                    <template #default="{ id: fid, invalid, describedBy }">
                      <RichTextEditor
                        :id="fid"
                        v-model="form.about"
                        mode="compact"
                        placeholder="Ceritakan pendekatan kerja dan fokus peranmu di tim"
                        :max-length="5000"
                        :invalid="invalid"
                        :described-by="describedBy"
                      />
                    </template>
                  </FormField>
                </CollapseSection>
                <CollapseSection
                  v-model:open="open.skills"
                  title="Keahlian"
                  :summary="summaries.skills"
                  :invalid="invalidSections.has('skills')"
                >
                  <ChipInput :editable="personal" v-model="form.skills" :errors="mergedErrors()" />
                  <span v-if="errorFor('skills')" class="err" role="alert">{{
                    errorFor('skills')
                  }}</span>
                </CollapseSection>
                <CollapseSection
                  v-model:open="open.experiences"
                  title="Pengalaman"
                  :summary="summaries.experiences"
                  :invalid="invalidSections.has('experiences')"
                >
                  <RepeaterField
                    v-model="form.experiences"
                    collapsible
                    :create-item="blankExperience"
                    add-label="Tambah pengalaman"
                    empty-text="Belum ada pengalaman. Klik Tambah pengalaman untuk mengisi."
                    :item-title="(exp, i) => exp.title?.trim() || `Pengalaman ${i + 1}`"
                    :item-note="(exp) => [exp.org, exp.period].filter(Boolean).join(' · ')"
                    :item-invalid="(exp) => hasErrorIn(`experiences.${checkedIndex(exp)}.`)"
                  >
                    <template #default="{ item, update }">
                      <div class="f2">
                        <FormField label="Periode" required :error="rowError(item, 'period')">
                          <template #default="{ id: fid, invalid, describedBy }">
                            <input
                              :id="fid"
                              class="inp"
                              :value="item.period"
                              placeholder="2025 - kini"
                              maxlength="40"
                              :aria-invalid="invalid"
                              :aria-describedby="describedBy"
                              @input="update({ period: $event.target.value })"
                            />
                          </template>
                        </FormField>

                        <FormField
                          label="Jabatan / Peran"
                          required
                          :error="rowError(item, 'title')"
                        >
                          <template #default="{ id: fid, invalid, describedBy }">
                            <input
                              :id="fid"
                              class="inp"
                              :value="item.title"
                              placeholder="Contoh: Frontend Lead"
                              maxlength="255"
                              :aria-invalid="invalid"
                              :aria-describedby="describedBy"
                              @input="update({ title: $event.target.value })"
                            />
                          </template>
                        </FormField>
                      </div>

                      <LogoField
                        :endpoint="endpoint"
                        :model-value="item.logo"
                        :org="item.org"
                        :tone="form.tone"
                        :error="rowError(item, 'logo_media_id')"
                        @update:model-value="update({ logo: $event })"
                      />

                      <FormField
                        label="Organisasi / Proyek"
                        required
                        :error="rowError(item, 'org')"
                      >
                        <template #default="{ id: fid, invalid, describedBy }">
                          <input
                            :id="fid"
                            class="inp"
                            :value="item.org"
                            placeholder="3's Studio"
                            maxlength="255"
                            :aria-invalid="invalid"
                            :aria-describedby="describedBy"
                            @input="update({ org: $event.target.value })"
                          />
                        </template>
                      </FormField>

                      <FormField label="Deskripsi" optional :error="rowError(item, 'description')">
                        <template #default="{ id: fid, invalid, describedBy }">
                          <RichTextEditor
                            :id="fid"
                            :model-value="item.description"
                            mode="compact"
                            placeholder="Ringkasan kontribusi atau pencapaian"
                            :max-length="2000"
                            :invalid="invalid"
                            :described-by="describedBy"
                            @update:model-value="update({ description: $event })"
                          />
                        </template>
                      </FormField>
                    </template>
                  </RepeaterField>
                </CollapseSection>
                <CollapseSection
                  v-model:open="open.socials"
                  title="Tautan sosial"
                  :summary="summaries.socials"
                  :invalid="invalidSections.has('socials')"
                >
                  <div class="f2">
                    <FormField label="GitHub" optional :error="errorFor('socials.github')">
                      <template #default="{ id: fid, invalid, describedBy }">
                        <input
                          :id="fid"
                          v-model="form.socials.github"
                          class="inp"
                          placeholder="username"
                          maxlength="100"
                          :aria-invalid="invalid"
                          :aria-describedby="describedBy"
                        />
                      </template>
                    </FormField>

                    <FormField label="LinkedIn" optional :error="errorFor('socials.linkedin')">
                      <template #default="{ id: fid, invalid, describedBy }">
                        <input
                          :id="fid"
                          v-model="form.socials.linkedin"
                          class="inp"
                          placeholder="username atau URL"
                          maxlength="255"
                          :aria-invalid="invalid"
                          :aria-describedby="describedBy"
                        />
                      </template>
                    </FormField>

                    <FormField label="Instagram" optional :error="errorFor('socials.instagram')">
                      <template #default="{ id: fid, invalid, describedBy }">
                        <input
                          :id="fid"
                          v-model="form.socials.instagram"
                          class="inp"
                          placeholder="username"
                          maxlength="100"
                          :aria-invalid="invalid"
                          :aria-describedby="describedBy"
                        />
                      </template>
                    </FormField>

                    <FormField label="Situs web" optional :error="errorFor('socials.website')">
                      <template #default="{ id: fid, invalid, describedBy }">
                        <input
                          :id="fid"
                          v-model="form.socials.website"
                          type="url"
                          class="inp"
                          placeholder="https://contoh.id"
                          maxlength="255"
                          :aria-invalid="invalid"
                          :aria-describedby="describedBy"
                        />
                      </template>
                    </FormField>
                  </div>
                </CollapseSection>
              </FormLock>
            </form>
            <MemberAccess
              v-if="!personal && currentMember"
              :key="currentMember.id"
              :member="currentMember"
            />
          </div>
        </div>

        <aside class="editor-side" aria-label="Pratinjau kartu anggota">
          <div class="leaf preview-card">
            <MemberAvatar :member="previewMember" class="prev-av" />
            <div class="prev-body">
              <StatusBadge kind="member" :status="form.is_available" />
              <h2>{{ previewMember.name }}</h2>
              <p class="prev-role">{{ previewMember.role }}</p>
              <p v-if="form.bio" class="prev-bio">{{ form.bio }}</p>
            </div>
          </div>
        </aside>
      </div>
    </template>

    <AppModal :open="leaveModalOpen" title="Tinggalkan editor?" @close="leaveModalOpen = false">
      <p class="sb2">Perubahan profil anggota yang belum disimpan akan hilang.</p>
      <template #footer>
        <AppButton variant="ghost" @click="confirmLeave">Buang perubahan</AppButton>
        <AppButton @click="leaveModalOpen = false">Lanjut mengedit</AppButton>
      </template>
    </AppModal>
  </section>
</template>

<style scoped>
.preview-card {
  overflow: hidden;
}

.prev-av {
  width: 100%;
  aspect-ratio: 1;
  border-radius: 0;
}

.prev-body {
  min-width: 0;
  padding: 18px 20px 20px;
  overflow-wrap: anywhere;
}

.prev-body h2 {
  margin-top: 6px;
  font-size: 21px;
}

.prev-role {
  color: var(--color-muted);
}

.prev-bio {
  margin-top: var(--space-2);
}

.lbl {
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
}

.choice {
  display: flex;
  gap: var(--space-2);
}

.choice button {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  height: 44px;
  padding: 0 16px 0 10px;
  border: 1px solid var(--color-line-strong);
  border-radius: var(--radius-pill);
  background: none;
  font-weight: var(--weight-semibold);
  cursor: pointer;
}

.choice button.on {
  border-color: var(--color-ink);
  box-shadow: inset 0 0 0 1px var(--color-ink);
}

.swatch {
  width: 24px;
  height: 24px;
  border: 1px solid var(--color-line);
  border-radius: 50%;
  background: var(--color-accent-blue);
}

.swatch.sage {
  background: var(--color-accent-sage);
}

.swatch.lime {
  background: var(--color-accent-lime);
}

.media-link {
  justify-self: start;
  color: var(--color-muted);
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
}

.err {
  color: var(--color-danger);
  font-size: var(--text-sm);
  font-weight: 700;
}

@media (max-width: 1120px) {
  .preview-card {
    display: grid;
    grid-template-columns: 150px minmax(0, 1fr);
  }

  .prev-av {
    height: 100%;
    aspect-ratio: auto;
  }
}

@media (max-width: 860px) {
  .preview-card {
    grid-template-columns: 92px minmax(0, 1fr);
  }

  .prev-body {
    padding: 12px 16px;
  }

  .prev-body h2 {
    margin-top: 2px;
    font-size: var(--text-md);
  }

  .prev-bio {
    display: none;
  }
}
</style>
