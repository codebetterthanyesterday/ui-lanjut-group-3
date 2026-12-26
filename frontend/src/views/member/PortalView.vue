<script setup>
import { ref, onMounted, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { apiFetch } from '@/composables/useApi'
import { useAuth } from '@/composables/useAuth'
import { useFormState } from '@/composables/useFormState'
import { useSections } from '@/composables/useSections'
import { useTouch } from '@/composables/useTouch'
import { useToast } from '@/composables/useToast'
import { deviceName } from '@/utils/deviceName'
import FormField from '@/components/FormField.vue'
import FormLock from '@/components/FormLock.vue'
import MemberAvatar from '@/components/MemberAvatar.vue'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import PreviewFrame from '@/components/PreviewFrame.vue'
import CollapseSection from '@/components/admin/CollapseSection.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import UiState from '@/components/UiState.vue'
import MemberDetailView from '@/views/public/MemberDetailView.vue'
const route = useRoute(),
  router = useRouter()
const { user } = useAuth(),
  { toast } = useToast()
const page = route.name.slice(3)
const data = ref(null),
  error = ref(''),
  phone = ref(useTouch() && window.innerWidth <= 860)
const password = ref({})
const passwordErrors = ref({})
const { submitting: busy, isRunning, run: track } = useFormState()
const WAIT = 'Tunggu proses sebelumnya selesai.'
const DATE = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
const date = (value) => (value ? DATE.format(new Date(value)) : 'Belum pernah')
const profile = computed(() => data.value?.profile)

// Isian yang dihitung backend untuk kelengkapan profil; yang kosong ditawarkan untuk dilengkapi.
const missing = computed(() => {
  const p = profile.value
  if (!p) return []
  const filled = (value) =>
    value && typeof value === 'object' ? Object.keys(value).length > 0 : Boolean(value)
  return [
    ['Foto profil', p.photo],
    ['Kota', p.city],
    ['Email publik', p.email],
    ['Bio singkat', p.bio],
    ['Tentang', p.about],
    ['Keahlian', p.skills],
    ['Pengalaman', data.value.experience_count],
    ['Tautan sosial', p.socials],
  ]
    .filter(([, value]) => !filled(value))
    .map(([label]) => label)
})

const { open } = useSections([], ['password'])
async function load() {
  error.value = ''
  try {
    if (page === 'preview') {
      data.value = {}
      return
    }
    if (page === 'history' || page === 'frame') {
      const { data: profile } = await apiFetch('/member/profile')
      if (page === 'history')
        data.value = { profile, history: await apiFetch('/member/profile/revisions') }
      else {
        const dashboard = await apiFetch('/member/dashboard')
        const published = await apiFetch('/members/' + dashboard.profile.slug)
        data.value = {
          profile: {
            ...published.data,
            ...profile,
            cv_url: profile.cv_media_id
              ? (await apiFetch('/member/media/' + profile.cv_media_id)).data.url
              : null,
          },
        }
      }
    } else data.value = await apiFetch(page === 'account' ? '/auth/sessions' : '/member/' + page)
  } catch (e) {
    error.value = e.payload?.message || e.message
  }
}
onMounted(load)
const run = (name, path, method, body, message, after = load) =>
  track(name, async () => {
    passwordErrors.value = {}
    try {
      await apiFetch(path, { method, body })
      toast(message)
      await after()
    } catch (e) {
      passwordErrors.value = e.fieldErrors ?? {}
      toast(e.payload?.message || e.message, { bad: true })
    }
  })
const savePassword = () =>
  run('password', '/auth/password', 'PUT', password.value, 'Kata sandi diperbarui', () => {
    password.value = {}
    return load()
  })
function restore(id) {
  if (profile.value.has_draft && !window.confirm('Ganti draf saat ini dengan revisi ini?')) return
  const { version, draft_version } = profile.value
  run(
    id,
    '/member/profile/revisions/' + id + '/restore',
    'POST',
    { version, draft_version },
    'Revisi menjadi draf',
    () => router.push('/member/profile'),
  )
}
</script>
<template>
  <MemberDetailView
    v-if="page === 'frame' && profile"
    :slug="profile.slug || 'preview'"
    :preview="profile"
  />
  <section v-else class="page">
    <header v-if="page !== 'frame'" class="ahead">
      <h1>{{ route.meta.title }}</h1>
      <AppButton v-if="page === 'dashboard'" to="/member/profile" icon="edit">
        Ubah profil
      </AppButton>
      <div v-else-if="page === 'preview'" class="filters" role="group" aria-label="Ukuran layar">
        <button type="button" :class="{ on: !phone }" :aria-pressed="!phone" @click="phone = false">
          Desktop
        </button>
        <button type="button" :class="{ on: phone }" :aria-pressed="phone" @click="phone = true">
          HP
        </button>
      </div>
    </header>

    <UiState :loading="!data && !error" :error="error" :rows="4" @retry="load">
      <template v-if="data && page === 'dashboard'">
        <div class="leaf stats">
          <RouterLink class="num" to="/member/profile">
            <b>{{ data.completion }}%</b>
            <span>Kelengkapan profil</span>
            <small>{{ data.draft ? 'Ada draf belum terbit' : 'Profil terbit' }}</small>
          </RouterLink>
          <RouterLink class="num" to="/member/projects">
            <b>{{ profile.project_count }}</b>
            <span>Proyek terbit</span>
            <small>Kelola proyek</small>
          </RouterLink>
          <RouterLink class="num" to="/member/profile">
            <b>{{ data.experience_count }}</b>
            <span>Pengalaman</span>
            <small>Tampil di profil</small>
          </RouterLink>
        </div>
        <div v-if="data.awaiting" class="leaf">
          <RouterLink class="line" to="/member/projects">
            <span class="line-text">
              <b>{{ data.awaiting }} proyek menunggu jawabanmu</b>
              <small>Undangan tim atau tawaran jabatan ketua</small>
            </span>
            <AppIcon name="chevR" :size="18" class="soft-icon" />
          </RouterLink>
        </div>
        <div class="cols">
          <section class="leaf" aria-labelledby="todo-title">
            <header class="leaf-head"><h2 id="todo-title">Lengkapi profil</h2></header>
            <p v-if="!missing.length" class="quiet">Semua bagian profil sudah terisi.</p>
            <ul v-else class="plain-list">
              <li v-for="label in missing" :key="label" class="line-item">
                <RouterLink to="/member/profile" class="line">
                  <span class="line-text"
                    ><b>{{ label }}</b></span
                  >
                  <span class="line-meta">Isi</span>
                  <AppIcon name="chevR" :size="18" class="soft-icon" />
                </RouterLink>
              </li>
            </ul>
          </section>
          <section class="leaf" aria-labelledby="public-title">
            <header class="leaf-head"><h2 id="public-title">Profil publik</h2></header>
            <div class="public">
              <MemberAvatar :member="profile" round class="public-avatar" />
              <div class="line-text">
                <b>{{ profile.name }}</b>
                <small>{{ profile.role }}</small>
              </div>
            </div>
            <div class="public-foot">
              <StatusBadge kind="member" :status="Boolean(profile.available)" />
              <small class="line-meta">Diperbarui {{ date(data.updated_at) }}</small>
              <div class="public-acts">
                <AppButton variant="soft" size="sm" to="/member/preview">Pratinjau</AppButton>
                <AppButton variant="ghost" size="sm" icon="arrowUR" :to="'/team/' + profile.slug">
                  Lihat di situs
                </AppButton>
              </div>
            </div>
          </section>
        </div>
      </template>

      <div v-else-if="data && page === 'history'" class="leaf">
        <p v-if="!data.history.length" class="filtered-empty">Belum ada revisi.</p>
        <ul v-else class="plain-list">
          <li v-for="(row, index) in data.history" :key="row.id" class="line-item">
            <div class="line">
              <span class="line-text">
                <b>{{ date(row.created_at) }}</b>
                <small>{{ index === 0 ? 'Revisi terakhir' : `Versi #${row.id}` }}</small>
              </span>
              <AppButton
                variant="soft"
                size="sm"
                :loading="isRunning(row.id)"
                :disabled="busy"
                :disabled-reason="WAIT"
                @click="restore(row.id)"
              >
                Pulihkan sebagai draf
              </AppButton>
            </div>
          </li>
        </ul>
        <p v-if="data.history.length" class="leaf-note">
          Profil publik tidak berubah sampai draf diterbitkan.
        </p>
      </div>

      <PreviewFrame
        v-else-if="data && page === 'preview'"
        title="Pratinjau profil"
        src="/member/preview/frame"
        :phone="phone"
      />

      <div v-else-if="data && page === 'account'" class="leaf">
        <CollapseSection
          v-model:open="open.password"
          title="Kata sandi"
          :summary="`Email login ${user?.email ?? ''}`"
        >
          <form class="stack-form flush password" @submit.prevent="savePassword">
            <p class="line-meta">Email login: {{ user?.email }}, terpisah dari email publik.</p>
            <FormLock :locked="isRunning('password')">
              <FormField
                v-slot="{ id, invalid, describedBy }"
                label="Kata sandi saat ini"
                :error="passwordErrors.current_password"
              >
                <input
                  :id="id"
                  v-model="password.current_password"
                  class="inp"
                  :aria-invalid="invalid"
                  :aria-describedby="describedBy"
                  autocomplete="current-password"
                  type="password"
                  required
                />
              </FormField>
              <FormField
                v-slot="{ id, invalid, describedBy }"
                label="Kata sandi baru"
                hint="Minimal 8 karakter"
                :error="passwordErrors.password"
              >
                <input
                  :id="id"
                  v-model="password.password"
                  class="inp"
                  :aria-invalid="invalid"
                  :aria-describedby="describedBy"
                  autocomplete="new-password"
                  type="password"
                  minlength="8"
                  maxlength="72"
                  required
                />
              </FormField>
              <FormField
                v-slot="{ id, invalid, describedBy }"
                label="Konfirmasi kata sandi"
                :error="passwordErrors.password_confirmation"
              >
                <input
                  :id="id"
                  v-model="password.password_confirmation"
                  class="inp"
                  :aria-invalid="invalid"
                  :aria-describedby="describedBy"
                  autocomplete="new-password"
                  type="password"
                  required
                />
              </FormField>
            </FormLock>
            <AppButton type="submit" :loading="isRunning('password')" :disabled="busy"
              >Perbarui kata sandi</AppButton
            >
          </form>
        </CollapseSection>
        <CollapseSection
          v-model:open="open.sessions"
          title="Sesi aktif"
          :summary="`${data.sessions.length} perangkat`"
        >
          <ul class="plain-list sessions">
            <li v-for="s in data.sessions" :key="s.id">
              <span class="line-text">
                <b>{{ deviceName(s.name) }}</b>
                <small>
                  {{
                    s.id === data.current
                      ? 'Perangkat ini'
                      : `Terakhir aktif ${date(s.last_used_at || s.created_at)}`
                  }}
                </small>
              </span>
              <AppButton
                v-if="s.id !== data.current"
                variant="soft"
                size="sm"
                :loading="isRunning(s.id)"
                :disabled="busy"
                :disabled-reason="WAIT"
                @click="run(s.id, '/auth/sessions/' + s.id, 'DELETE', undefined, 'Sesi dicabut')"
              >
                Cabut sesi
              </AppButton>
            </li>
          </ul>
        </CollapseSection>
      </div>
    </UiState>
  </section>
</template>

<style scoped>
.quiet {
  padding: 6px 22px 22px;
  color: var(--color-muted);
}

.soft-icon {
  flex: none;
  color: var(--color-muted);
}

.public {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px 22px 14px;
}

.public-avatar {
  flex: none;
  width: 52px;
  height: 52px;
}

.public-foot {
  display: grid;
  justify-items: start;
  gap: 4px;
  padding: 0 22px 20px;
}

.public-acts {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 10px;
}

.stack-form {
  display: grid;
  justify-items: start;
  gap: 14px;
  padding: 4px 22px 24px;
}

.stack-form.flush {
  padding: 0;
}

.stack-form .field {
  width: 100%;
}

.password .field {
  max-width: 420px;
}

.sessions li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  min-height: 48px;
  padding: 6px 0;
}

.sessions li + li {
  border-top: 1px solid var(--color-line);
}

@media (max-width: 860px) {
  .stack-form {
    padding-inline: 18px;
  }
}
</style>
