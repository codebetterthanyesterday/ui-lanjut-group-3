<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import MemberAccess from '@/components/admin/MemberAccess.vue'
import { apiFetch } from '@/composables/useApi'
import AppButton from '@/components/AppButton.vue'
import AppModal from '@/components/AppModal.vue'
import ChipInput from '@/components/ChipInput.vue'
import FormField from '@/components/FormField.vue'
import ImageUploader from '@/components/ImageUploader.vue'
import LogoField from '@/components/admin/LogoField.vue'
import MemberAvatar from '@/components/MemberAvatar.vue'
import RepeaterField from '@/components/RepeaterField.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import UiState from '@/components/UiState.vue'
import { setBreadcrumbLabel, resetBreadcrumbLabel } from '@/composables/useBreadcrumb'
import { MEMBER_ROLES, MEMBER_TONES, useMembers } from '@/composables/useMembers'
import { useToast } from '@/composables/useToast'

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
  saving,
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
    status.value = d.has_draft ? 'Draf tersimpan' : 'Profil terbit'
    void refreshMedia()
  }
  if (payload?.data) {
    hydrateForm(payload.data)
    setBreadcrumbLabel(payload.data.name)
  }
}

watch(
  () => form.role_key,
  (nextKeyVal, prevKeyVal) => {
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

  localErrors.value = errs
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
  busy = ref(false),
  library = ref([])
const images = computed(() => library.value.filter((f) => f.mime_type.startsWith('image/')))
const pdfs = computed(() => library.value.filter((f) => f.mime_type === 'application/pdf'))
const endpoint = props.personal ? '/member/media' : '/admin/media'
async function refreshMedia() {
  if (!props.personal) return
  try {
    library.value = (await apiFetch('/member/media')).data
  } catch {
    toast('Pustaka media gagal dimuat', { bad: true })
  }
}
let timer
function schedule() {
  clearTimeout(timer)
  if (props.personal && isDirty.value && !conflict.value && !busy.value)
    timer = setTimeout(() => saveDraft('auto'), 1200)
}
watch(serializeForm, schedule)
onBeforeUnmount(() => clearTimeout(timer))
async function saveDraft(action) {
  if (busy.value) return
  clearTimeout(timer)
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
  busy.value = true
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
    if (e.status === 409) conflict.value = true
  } finally {
    busy.value = false
    if (snapshot !== serializeForm()) schedule()
  }
}
async function submit() {
  if (props.personal) return saveDraft('manual')
  localErrors.value = {}
  if (!validateLocal()) {
    toast('Periksa kembali isian yang ditandai.', { bad: true })
    return
  }

  const payload = buildPayload()
  if (currentMember.value?.version) payload.version = currentMember.value.version
  const saved = isNew.value ? await createMember(payload) : await updateMember(props.id, payload)

  if (!saved) {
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
    <header class="ahead">
      <div>
        <small>{{ personal ? 'Profil saya' : isNew ? 'Anggota baru' : 'Edit anggota' }}</small>
        <h1>{{ isNew ? 'Tambah Anggota' : form.name || 'Ubah Anggota' }}</h1>
        <p>Atur profil, warna pita, skill, tautan sosial, dan riwayat pengalaman.</p>
      </div>
      <AppButton
        :to="personal ? '/member' : { name: 'admin-members' }"
        variant="ghost"
        icon="arrowL"
      >
        {{ personal ? 'Ikhtisar' : 'Kembali ke daftar' }}
      </AppButton>
    </header>

    <UiState
      v-if="showEditState"
      :loading="loadingDetail || (!currentMember && !detailError)"
      :error="detailError"
      :rows="4"
      error-title="Gagal memuat data anggota"
      @retry="load"
    />

    <div v-else class="editor-grid">
      <div class="stacked">
        <MemberAccess
          v-if="!personal && currentMember"
          :key="currentMember.id"
          :member="currentMember"
        />
        <form class="form" novalidate @submit.prevent="submit">
          <div v-if="saveError && saveError.status !== 422" class="banner-err" role="alert">
            {{ saveError.message }}
          </div>

          <section class="panel">
            <h2>Identitas & Peran</h2>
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

            <div class="f2 align-center">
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

              <div class="field">
                <span class="lbl">Status ketersediaan</span>
                <div class="avail-row">
                  <button
                    type="button"
                    class="switch"
                    :class="{ on: form.is_available }"
                    role="switch"
                    :aria-checked="form.is_available"
                    aria-label="Status ketersediaan menerima proyek"
                    @click="form.is_available = !form.is_available"
                  ></button>
                  <StatusBadge kind="member" :status="form.is_available" />
                </div>
              </div>
            </div>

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
                <textarea
                  :id="fid"
                  v-model="form.about"
                  class="inp"
                  placeholder="Ceritakan pendekatan kerja dan fokus peranmu di tim"
                  maxlength="5000"
                  :aria-invalid="invalid"
                  :aria-describedby="describedBy"
                ></textarea>
              </template>
            </FormField>
          </section>

          <section class="panel">
            <h2>Foto</h2>
            <p class="panel-note">
              Tampil di halaman Tim dan profil. Tanpa foto, avatar inisial berwarna pita yang
              dipakai.
            </p>
            <ImageUploader
              :endpoint="endpoint"
              @uploaded="refreshMedia"
              v-model="form.photo"
              label="Foto anggota"
              :error="errorFor('photo_media_id')"
            />
            <template v-if="personal">
              <label v-if="images.length"
                >Foto dari pustaka<select
                  @change="
                    form.photo = images.find((f) => f.id === Number($event.target.value)) || null
                  "
                >
                  <option value="">Pilih foto</option>
                  <option v-for="f in images" :key="f.id" :value="f.id">
                    {{ f.original_name }}
                  </option>
                </select></label
              >
              <label
                >CV publik<select v-model="form.cv_media_id">
                  <option :value="null">Tanpa CV</option>
                  <option v-for="f in pdfs" :key="f.id" :value="f.id">{{ f.original_name }}</option>
                </select></label
              >
              <RouterLink to="/member/media">Unggah PDF atau gambar ke Media →</RouterLink>
            </template>
          </section>

          <section class="panel">
            <h2>Keahlian (Skill)</h2>
            <p class="panel-note">Tambahkan skill dan atur tingkat penguasaan (0–100).</p>
            <ChipInput :editable="personal" v-model="form.skills" :errors="mergedErrors()" />
            <span v-if="errorFor('skills')" class="err" role="alert">{{ errorFor('skills') }}</span>
          </section>

          <section class="panel">
            <h2>Tautan Sosial</h2>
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
          </section>

          <section class="panel">
            <h2>Riwayat Pengalaman</h2>
            <p class="panel-note">Urutan baris di sini menjadi urutan tampil di profil anggota.</p>
            <RepeaterField
              v-model="form.experiences"
              :create-item="blankExperience"
              add-label="Tambah pengalaman"
              empty-text="Belum ada pengalaman. Klik Tambah pengalaman untuk mengisi."
              :item-title="(exp, i) => exp.title?.trim() || `Pengalaman #${i + 1}`"
            >
              <template #default="{ item, index, update }">
                <div class="f2">
                  <FormField
                    label="Periode"
                    required
                    :error="errorFor(`experiences.${index}.period`)"
                  >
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
                    :error="errorFor(`experiences.${index}.title`)"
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

                <select
                  v-if="personal && images.length"
                  aria-label="Logo dari pustaka"
                  @change="
                    update({
                      logo: images.find((f) => f.id === Number($event.target.value)) || null,
                    })
                  "
                >
                  <option value="">Pilih logo dari pustaka</option>
                  <option v-for="f in images" :key="f.id" :value="f.id">
                    {{ f.original_name }}
                  </option>
                </select>
                <LogoField
                  :endpoint="endpoint"
                  :model-value="item.logo"
                  :org="item.org"
                  :tone="form.tone"
                  :error="errorFor(`experiences.${index}.logo_media_id`)"
                  @update:model-value="update({ logo: $event })"
                />

                <FormField
                  label="Organisasi / Proyek"
                  required
                  :error="errorFor(`experiences.${index}.org`)"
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

                <FormField
                  label="Deskripsi"
                  optional
                  :error="errorFor(`experiences.${index}.description`)"
                >
                  <template #default="{ id: fid, invalid, describedBy }">
                    <textarea
                      :id="fid"
                      class="inp"
                      :value="item.description"
                      placeholder="Ringkasan kontribusi atau pencapaian"
                      maxlength="2000"
                      :aria-invalid="invalid"
                      :aria-describedby="describedBy"
                      @input="update({ description: $event.target.value })"
                    ></textarea>
                  </template>
                </FormField>
              </template>
            </RepeaterField>
          </section>

          <div v-if="personal" class="panel">
            <p role="status">{{ busy ? 'Menyimpan…' : status }}</p>
            <p v-if="conflict" role="alert">
              Profil telah berubah. Muat ulang dan tinjau versi terbaru sebelum menerbitkan.
            </p>
            <div class="form-acts">
              <AppButton :disabled="busy" variant="ghost" @click="saveDraft('discard')"
                >Buang draf</AppButton
              >
              <AppButton :disabled="busy" variant="soft" type="submit">Simpan draf</AppButton>
              <AppButton :disabled="busy" variant="soft" @click="saveDraft('preview')"
                >Pratinjau</AppButton
              >
              <AppButton :disabled="busy" @click="saveDraft('publish')">Terbitkan</AppButton>
            </div>
          </div>
          <div v-else class="form-acts">
            <AppButton :to="personal ? '/member' : { name: 'admin-members' }" variant="ghost"
              >Batal</AppButton
            >
            <AppButton type="submit" icon="check" :loading="saving">
              {{ isNew ? 'Simpan anggota' : 'Simpan perubahan' }}
            </AppButton>
          </div>
        </form>
      </div>

      <aside class="preview-col" aria-label="Pratinjau kartu anggota">
        <div class="preview-card">
          <MemberAvatar :member="previewMember" class="prev-av" />
          <div class="prev-body">
            <StatusBadge kind="member" :status="form.is_available" />
            <h3>{{ previewMember.name }}</h3>
            <p class="prev-role">{{ previewMember.role }}</p>
            <p v-if="form.bio" class="prev-bio">“{{ form.bio }}”</p>
          </div>
        </div>
      </aside>
    </div>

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
.stacked,
.form,
.panel {
  min-width: 0;
  grid-template-columns: minmax(0, 1fr);
}
.stacked {
  display: grid;
  gap: var(--space-4);
}
.form-acts {
  flex-wrap: wrap;
}

.ahead {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: var(--space-4);
  flex-wrap: wrap;
  padding-bottom: var(--space-4);
  border-bottom: 1.5px solid var(--color-ink);
  margin-bottom: var(--space-5);
}

.ahead small {
  font-weight: 700;
  color: var(--color-muted);
}

.ahead h1 {
  font-size: clamp(36px, 5vw, 64px);
  font-weight: var(--weight-black);
  letter-spacing: -0.05em;
  line-height: 0.92;
  margin-top: 6px;
}

.ahead p {
  color: var(--color-muted);
  margin-top: var(--space-2);
  font-weight: var(--weight-semibold);
}

.editor-grid {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(260px, 1fr);
  gap: var(--space-6);
  align-items: start;
}

.form {
  display: grid;
  gap: var(--space-5);
}

.panel {
  display: grid;
  gap: var(--space-4);
  padding: var(--space-5);
  border-radius: var(--radius-2xl);
  border: 1.5px solid var(--color-line-strong);
  background: var(--color-surface);
}

.panel h2 {
  font-size: var(--text-xl);
  font-weight: var(--weight-bold);
}

.panel-note {
  color: var(--color-muted);
  font-size: var(--text-sm);
  margin-top: calc(-1 * var(--space-2));
}

.f2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-4);
}

.align-center {
  align-items: end;
}

.field {
  display: grid;
  gap: 8px;
}

.lbl {
  font-weight: 700;
  font-size: 14.5px;
}

.choice {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.choice button {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 42px;
  padding: 0 16px;
  border-radius: var(--radius-pill);
  border: 1.5px solid var(--color-line-strong);
  background: var(--color-surface);
  font-weight: 700;
  cursor: pointer;
  transition: all var(--duration-fast) var(--ease-spring);
}

.choice button.on {
  background: var(--color-accent-lime);
  border-color: var(--palette-dark);
  color: var(--color-on-accent);
}

.swatch {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 1px solid rgb(0 0 0 / 0.2);
}

.swatch.blue {
  background: var(--color-accent-blue);
}

.swatch.sage {
  background: var(--color-accent-sage);
}

.swatch.lime {
  background: var(--color-accent-lime);
}

.avail-row {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-height: 42px;
}

.switch {
  width: 48px;
  height: 28px;
  border-radius: var(--radius-pill);
  border: 0;
  background: var(--color-line-strong);
  position: relative;
  cursor: pointer;
  transition: background var(--duration-base);
  flex: none;
}

.switch::after {
  content: '';
  position: absolute;
  top: 3px;
  left: 3px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--palette-white);
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.3);
  transition: transform var(--duration-slow) var(--ease-spring);
}

.switch.on {
  background: var(--color-primary);
}

.switch.on::after {
  transform: translateX(20px);
}

.form-acts {
  display: flex;
  gap: var(--space-3);
  justify-content: flex-end;
  flex-wrap: wrap;
}

.banner-err {
  padding: 14px 16px;
  border-radius: var(--radius-lg);
  background: var(--color-danger-bg);
  color: var(--color-danger);
  font-weight: 700;
}

.err {
  color: var(--color-danger);
  font-size: 13.5px;
  font-weight: 700;
}

.preview-col {
  position: sticky;
  top: 24px;
}

.preview-card {
  border-radius: var(--radius-2xl);
  border: 1.5px solid var(--color-line-strong);
  background: var(--color-surface);
  overflow: hidden;
}

.prev-av {
  width: 100%;
  aspect-ratio: 4 / 3;
}

.prev-body {
  padding: var(--space-4);
  display: grid;
  gap: var(--space-2);
}

.prev-body h3 {
  font-size: var(--text-xl);
  font-weight: var(--weight-black);
  margin-top: var(--space-1);
}

.prev-role {
  font-weight: 700;
  color: var(--color-muted);
}

.prev-bio {
  font-size: var(--text-sm);
  line-height: 1.45;
}

.sb2 {
  color: var(--color-muted);
}

@media (max-width: 960px) {
  .editor-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .preview-col {
    order: -1;
    position: static;
  }
}

@media (max-width: 700px) {
  .panel {
    padding: var(--space-3);
  }
  .panel :is(input, select, textarea) {
    min-width: 0;
    max-width: 100%;
  }

  .f2 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
