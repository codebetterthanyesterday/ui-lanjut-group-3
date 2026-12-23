<script setup>
import { ref, onBeforeUnmount, onMounted, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { apiFetch } from '@/composables/useApi'
import { useAuth } from '@/composables/useAuth'
import { useSections } from '@/composables/useSections'
import { useTouch } from '@/composables/useTouch'
import { useToast } from '@/composables/useToast'
import { deviceName } from '@/utils/deviceName'
import FormField from '@/components/FormField.vue'
import MemberAvatar from '@/components/MemberAvatar.vue'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import ActionMenu from '@/components/admin/ActionMenu.vue'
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
  busy = ref(false),
  phone = ref(useTouch() && window.innerWidth <= 860)
const password = ref({}),
  proposal = ref({})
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
const openProject = ref(null)

// ---- Urutan proyek: unggulan tampil dulu, lalu personal_order di tiap kelompok ----
const projects = computed(() =>
  [...(data.value?.projects ?? [])].sort(
    (a, b) => b.personal_featured - a.personal_featured || a.personal_order - b.personal_order,
  ),
)
const canSwap = (a, b) => Boolean(a && b && a.personal_featured === b.personal_featured)

async function moveProject(from, to) {
  if (busy.value || !canSwap(projects.value[from], projects.value[to])) return
  const next = [...projects.value]
  next.splice(to, 0, ...next.splice(from, 1))
  const changed = next.filter((project, index) => project.personal_order !== index)
  const before = changed.map((project) => project.personal_order)
  next.forEach((project, index) => (project.personal_order = index))
  busy.value = true
  try {
    for (const project of changed) {
      await apiFetch('/member/projects/' + project.id, {
        method: 'PATCH',
        body: { personal_order: project.personal_order },
      })
    }
    toast('Urutan proyek disimpan')
  } catch (e) {
    changed.forEach((project, index) => (project.personal_order = before[index]))
    toast(e.payload?.message || e.message, { bad: true })
  } finally {
    busy.value = false
  }
}

const PROPOSAL_STATUS = { pending: 'Menunggu', accepted: 'Disetujui', rejected: 'Ditolak' }

// ---- Pratinjau: halaman dirender pada lebar aslinya lalu diperkecil agar muat ----
// Tanpa ini, "Desktop" di HP hanya menampilkan tata letak HP.
const stage = ref(null)
const stageSize = ref({ width: 0, height: 0 })
const frameStyle = computed(() => {
  const width = phone.value ? 390 : 1280
  const scale = Math.min(1, (stageSize.value.width || width) / width)
  return {
    width: `${width}px`,
    height: `${stageSize.value.height / scale}px`,
    transform: `scale(${scale})`,
  }
})
let observer = null
watch(stage, (el) => {
  observer?.disconnect()
  if (!el || typeof ResizeObserver === 'undefined') return
  observer = new ResizeObserver(([entry]) => {
    stageSize.value = { width: entry.contentRect.width, height: entry.contentRect.height }
  })
  observer.observe(el)
})
onBeforeUnmount(() => observer?.disconnect())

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
async function run(path, method, body, message, after) {
  if (busy.value) return
  busy.value = true
  try {
    await apiFetch(path, { method, body })
    toast(message)
    if (after) await after()
    else await load()
  } catch (e) {
    toast(e.payload?.message || e.message, { bad: true })
  } finally {
    busy.value = false
  }
}
function restore(id) {
  if (profile.value.has_draft && !window.confirm('Ganti draf saat ini dengan revisi ini?')) return
  const { version, draft_version } = profile.value
  run(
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
            <small>Kelola kontribusi</small>
          </RouterLink>
          <RouterLink class="num" to="/member/profile">
            <b>{{ data.experience_count }}</b>
            <span>Pengalaman</span>
            <small>Tampil di profil</small>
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

      <template v-else-if="data && page === 'projects'">
        <div class="leaf">
          <p v-if="!projects.length" class="filtered-empty">Belum ada proyek terbit.</p>
          <ul v-else class="plain-list">
            <li v-for="(p, index) in projects" :key="p.id" class="line-item project">
              <div class="project-head">
                <button
                  type="button"
                  class="line"
                  :aria-expanded="openProject === p.id"
                  @click="openProject = openProject === p.id ? null : p.id"
                >
                  <span class="line-text">
                    <b>{{ p.title }}</b>
                    <small>{{ p.contribution || 'Kontribusi belum diisi' }}</small>
                  </span>
                  <span v-if="p.personal_featured || !p.visible" class="line-meta flags">
                    {{ p.visible ? 'Unggulan' : 'Disembunyikan' }}
                  </span>
                  <AppIcon name="chevD" :size="18" class="chev" />
                </button>
                <ActionMenu v-if="projects.length > 1" :label="`Urutan ${p.title}`">
                  <button
                    type="button"
                    :disabled="busy || !canSwap(p, projects[index - 1])"
                    @click="moveProject(index, index - 1)"
                  >
                    <AppIcon name="chevU" :size="18" />Naikkan urutan
                  </button>
                  <button
                    type="button"
                    :disabled="busy || !canSwap(p, projects[index + 1])"
                    @click="moveProject(index, index + 1)"
                  >
                    <AppIcon name="chevD" :size="18" />Turunkan urutan
                  </button>
                </ActionMenu>
              </div>
              <form
                v-if="openProject === p.id"
                class="stack-form"
                @submit.prevent="
                  run('/member/projects/' + p.id, 'PATCH', p, 'Kontribusi disimpan', () => {})
                "
              >
                <FormField v-slot="{ id }" label="Kontribusi saya">
                  <input
                    :id="id"
                    v-model="p.contribution"
                    class="inp"
                    maxlength="100"
                    placeholder="Contoh: Frontend dan integrasi API"
                  />
                </FormField>
                <label class="switch-line">
                  <button
                    type="button"
                    class="switch"
                    role="switch"
                    :aria-checked="Boolean(p.visible)"
                    aria-label="Tampil di profil"
                    @click="p.visible = !p.visible"
                  ></button>
                  Tampil di profil
                </label>
                <label class="switch-line">
                  <button
                    type="button"
                    class="switch"
                    role="switch"
                    :aria-checked="Boolean(p.personal_featured)"
                    aria-label="Unggulan saya"
                    @click="p.personal_featured = !p.personal_featured"
                  ></button>
                  Unggulan saya
                </label>
                <AppButton type="submit" :loading="busy">Simpan kontribusi</AppButton>
              </form>
            </li>
          </ul>
          <p v-if="projects.length" class="leaf-note">
            Perubahan langsung tampil di profil publik setelah disimpan.
          </p>
        </div>

        <div class="leaf">
          <CollapseSection
            v-model:open="open.propose"
            title="Ajukan proyek"
            :summary="
              data.proposals.length
                ? `${data.proposals.length} pengajuan`
                : 'Usulkan proyek baru ke admin'
            "
          >
            <ul v-if="data.proposals.length" class="plain-list proposals">
              <li v-for="p in data.proposals" :key="p.id">
                <b>{{ p.title }}</b>
                <span class="line-meta">{{ PROPOSAL_STATUS[p.status] }}</span>
              </li>
            </ul>
            <form
              class="stack-form flush"
              @submit.prevent="
                run('/member/proposals', 'POST', proposal, 'Pengajuan terkirim', () => {
                  proposal = {}
                  return load()
                })
              "
            >
              <FormField v-slot="{ id }" label="Judul">
                <input :id="id" v-model="proposal.title" class="inp" maxlength="120" required />
              </FormField>
              <FormField v-slot="{ id }" label="Ringkasan">
                <textarea
                  :id="id"
                  v-model="proposal.summary"
                  class="inp"
                  maxlength="2000"
                  required
                ></textarea>
              </FormField>
              <AppButton type="submit" :loading="busy">Kirim ke admin</AppButton>
            </form>
          </CollapseSection>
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
              <AppButton variant="soft" size="sm" :disabled="busy" @click="restore(row.id)">
                Pulihkan sebagai draf
              </AppButton>
            </div>
          </li>
        </ul>
        <p v-if="data.history.length" class="leaf-note">
          Profil publik tidak berubah sampai draf diterbitkan.
        </p>
      </div>

      <div v-else-if="data && page === 'preview'" ref="stage" class="frame" :class="{ phone }">
        <iframe title="Pratinjau profil" src="/member/preview/frame" :style="frameStyle"></iframe>
      </div>

      <div v-else-if="data && page === 'account'" class="leaf">
        <CollapseSection
          v-model:open="open.password"
          title="Kata sandi"
          :summary="`Email login ${user?.email ?? ''}`"
        >
          <form
            class="stack-form flush password"
            @submit.prevent="
              run('/auth/password', 'PUT', password, 'Kata sandi diperbarui', () => {
                password = {}
                return load()
              })
            "
          >
            <p class="line-meta">Email login: {{ user?.email }}, terpisah dari email publik.</p>
            <FormField v-slot="{ id }" label="Kata sandi saat ini">
              <input
                :id="id"
                v-model="password.current_password"
                class="inp"
                autocomplete="current-password"
                type="password"
                required
              />
            </FormField>
            <FormField v-slot="{ id }" label="Kata sandi baru" hint="Minimal 8 karakter">
              <input
                :id="id"
                v-model="password.password"
                class="inp"
                autocomplete="new-password"
                type="password"
                minlength="8"
                maxlength="72"
                required
              />
            </FormField>
            <FormField v-slot="{ id }" label="Konfirmasi kata sandi">
              <input
                :id="id"
                v-model="password.password_confirmation"
                class="inp"
                autocomplete="new-password"
                type="password"
                required
              />
            </FormField>
            <AppButton type="submit" :loading="busy">Perbarui kata sandi</AppButton>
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
                @click="run('/auth/sessions/' + s.id, 'DELETE', undefined, 'Sesi dicabut')"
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

.soft-icon,
.chev {
  flex: none;
  color: var(--color-muted);
}

.chev {
  transition: rotate var(--duration-base) var(--ease-out);
}

[aria-expanded='true'] > .chev {
  rotate: 180deg;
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

.project-head {
  display: flex;
  align-items: center;
  padding-right: 10px;
}

.project-head > .line {
  flex: 1;
  width: auto;
  min-width: 0;
}

.flags {
  flex: none;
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

.stack-form > .field {
  width: 100%;
}

.password > .field {
  max-width: 420px;
}

:is(.proposals, .sessions) li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  min-height: 48px;
  padding: 6px 0;
}

:is(.proposals, .sessions) li + li {
  border-top: 1px solid var(--color-line);
}

.frame {
  height: calc(100dvh - 150px);
  min-height: 480px;
  overflow: hidden;
  border: 1px solid var(--color-line);
  border-radius: 20px;
}

.frame.phone {
  max-width: 390px;
  margin-inline: auto;
}

.frame iframe {
  display: block;
  max-width: none;
  border: 0;
  transform-origin: top left;
}

@media (max-width: 860px) {
  .stack-form {
    padding-inline: 18px;
  }

  .project-head .line-text > b {
    white-space: normal;
  }

  .frame {
    height: calc(100dvh - 240px);
  }
}
</style>
