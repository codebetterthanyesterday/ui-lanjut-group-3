<script setup>
import { ref, onMounted, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { apiFetch } from '@/composables/useApi'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import MemberAvatar from '@/components/MemberAvatar.vue'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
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
  phone = ref(false)
const password = ref({}),
  proposal = ref({})
const date = (value) => new Date(value).toLocaleString('id-ID')
const profile = computed(() => data.value?.profile)
const todayLabel = new Date().toLocaleDateString('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})
const firstName = computed(
  () => (profile.value?.name || user.value?.name || 'Anggota').trim().split(/\s+/)[0],
)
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
              ? (await apiFetch('/member/media')).data.find((m) => m.id === profile.cv_media_id)
                  ?.url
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
  <section :class="{ page: page !== 'frame' }">
    <header v-if="page !== 'frame'" class="ahead">
      <div>
        <small v-if="page === 'dashboard'">{{ todayLabel }} · Halo, {{ firstName }}</small>
        <h1>{{ route.meta.title }}</h1>
        <p v-if="page === 'dashboard'">Ringkasan profil dan portofolio pribadi.</p>
      </div>
      <AppButton v-if="page === 'dashboard'" to="/member/profile" icon="edit" variant="accent">
        Edit profil
      </AppButton>
    </header>

    <UiState :loading="!data && !error" :error="error" :rows="4" @retry="load">
      <div v-if="data" :class="{ 'member-content': page !== 'frame' && page !== 'dashboard' }">
        <template v-if="page === 'dashboard'">
          <div class="nums">
            <RouterLink class="num hl" to="/member/profile">
              <small><AppIcon name="user" :size="16" />Kelengkapan profil</small>
              <b>{{ data.completion }}%</b>
              <span>{{ data.draft ? 'Ada draf belum terbit' : 'Profil terbit' }}</span>
            </RouterLink>
            <RouterLink class="num" to="/member/projects">
              <small><AppIcon name="grid" :size="16" />Proyek terbit</small>
              <b>{{ profile.project_count }}</b>
              <span>Kelola kontribusi</span>
            </RouterLink>
            <RouterLink class="num" to="/member/profile">
              <small><AppIcon name="star" :size="16" />Pengalaman</small>
              <b>{{ data.experience_count }}</b>
              <span>Kelola pengalaman</span>
            </RouterLink>
          </div>
          <div class="two">
            <div class="panel">
              <h2>Profil saya <RouterLink to="/member/profile">Kelola</RouterLink></h2>
              <div class="surface">
                <div class="actions">
                  <MemberAvatar :member="profile" round style="width: 3rem; height: 3rem" />
                  <div>
                    <b>{{ profile.name }}</b>
                    <p>
                      {{ profile.role }} · {{ profile.available ? 'Tersedia' : 'Sedang sibuk' }}
                    </p>
                  </div>
                </div>
                <progress aria-label="Kelengkapan profil" :value="data.completion" max="100" />
                <AppButton variant="soft" :to="'/team/' + profile.slug" icon="globe"
                  >Lihat profil publik</AppButton
                >
              </div>
            </div>
            <div class="panel">
              <h2>Aktivitas profil <RouterLink to="/member/history">Riwayat</RouterLink></h2>
              <div class="surface">
                <b>{{ data.draft ? 'Ada draf yang belum terbit' : 'Profil terbit' }}</b>
                <p>Diperbarui {{ date(data.updated_at) }}</p>
                <AppButton variant="soft" to="/member/preview" icon="layout">Pratinjau</AppButton>
              </div>
            </div>
          </div>
        </template>
        <template v-else-if="page === 'projects'">
          <p>
            Perubahan proyek langsung tampil setelah disimpan. Urutan terkecil tampil lebih dulu
            dalam kelompok yang sama.
          </p>
          <p v-if="!data.projects.length">Belum ada proyek terbit.</p>
          <form
            v-for="p in data.projects"
            :key="p.id"
            class="surface"
            @submit.prevent="
              run('/member/projects/' + p.id, 'PATCH', p, 'Kontribusi disimpan', () => {})
            "
          >
            <h2>{{ p.title }}</h2>
            <label>Kontribusi saya<input v-model="p.contribution" maxlength="255" /></label>
            <label
              >Urutan<input
                v-model.number="p.personal_order"
                type="number"
                min="0"
                max="9999"
                required
            /></label>
            <div class="actions">
              <span
                ><input :id="'v' + p.id" v-model="p.visible" type="checkbox" /><label
                  :for="'v' + p.id"
                  >Tampil di profil</label
                ></span
              >
              <span
                ><input :id="'f' + p.id" v-model="p.personal_featured" type="checkbox" /><label
                  :for="'f' + p.id"
                  >Unggulan saya</label
                ></span
              >
              <AppButton type="submit" :loading="busy">Simpan kontribusi</AppButton>
            </div>
          </form>
          <form
            class="surface"
            @submit.prevent="
              run('/member/proposals', 'POST', proposal, 'Pengajuan terkirim', () => {
                proposal = {}
                return load()
              })
            "
          >
            <h2>Ajukan proyek</h2>
            <label>Judul<input v-model="proposal.title" maxlength="120" required /></label>
            <label
              >Ringkasan<textarea v-model="proposal.summary" maxlength="2000" required />
            </label>
            <AppButton type="submit" :loading="busy">Kirim ke admin</AppButton>
            <p v-for="p in data.proposals" :key="p.id">
              {{ p.title }} ·
              {{ { pending: 'Menunggu', accepted: 'Disetujui', rejected: 'Ditolak' }[p.status] }}
            </p>
          </form></template
        >
        <template v-else-if="page === 'history'">
          <p>Pemulihan membuat draf. Profil publik tetap tampil sampai draf diterbitkan.</p>
          <p v-if="!data.history.length">Belum ada revisi.</p>
          <div v-for="row in data.history" :key="row.id" class="surface">
            <span>Versi #{{ row.id }} · {{ date(row.created_at) }}</span>
            <AppButton :loading="busy" @click="restore(row.id)">Pulihkan sebagai draf</AppButton>
          </div></template
        >
        <template v-else-if="page === 'preview'">
          <div class="actions">
            <AppButton variant="soft" @click="phone = !phone">{{
              phone ? 'Lebar penuh' : 'Tampilan ponsel'
            }}</AppButton
            ><AppButton to="/member/profile">Kembali ke editor</AppButton>
          </div>
          <iframe
            title="Pratinjau profil"
            :style="{
              maxWidth: phone ? '375px' : '100%',
              width: '100%',
              height: '78vh',
              border: '1px solid var(--color-line)',
              margin: '0 auto',
              borderRadius: 'var(--radius-xl)',
            }"
            src="/member/preview/frame"
          />
        </template>
        <MemberDetailView
          v-else-if="page === 'frame'"
          :slug="profile.slug || 'preview'"
          :preview="profile"
        />
        <template v-else-if="page === 'account'">
          <div class="actions">
            <AppButton v-if="user?.role === 'admin'" variant="soft" to="/admin" icon="layout"
              >Admin</AppButton
            >
            <AppButton variant="soft" to="/" icon="globe">Lihat situs</AppButton>
          </div>
          <form
            class="surface"
            @submit.prevent="
              run('/auth/password', 'PUT', password, 'Kata sandi diperbarui', () => {
                password = {}
                return load()
              })
            "
          >
            <h2>Ganti kata sandi</h2>
            <p>{{ user?.name }} · {{ user?.email }}</p>
            <p>Email login terpisah dari email publik.</p>
            <label
              >Kata sandi saat ini<input
                v-model="password.current_password"
                autocomplete="current-password"
                type="password"
                required
            /></label>
            <label
              >Kata sandi baru<input
                v-model="password.password"
                autocomplete="new-password"
                type="password"
                minlength="8"
                maxlength="72"
                required
            /></label>
            <label
              >Konfirmasi kata sandi<input
                v-model="password.password_confirmation"
                autocomplete="new-password"
                type="password"
                required
            /></label>
            <AppButton type="submit" :loading="busy">Perbarui kata sandi</AppButton>
          </form>
          <h2>Sesi aktif</h2>
          <article v-for="s in data.sessions" :key="s.id" class="surface">
            <p>
              {{ s.id === data.current ? 'Perangkat ini' : 'Sesi #' + s.id }} · {{ s.name }} ·
              Terakhir aktif
              {{ date(s.last_used_at || s.created_at) }}
            </p>
            <AppButton
              v-if="s.id !== data.current"
              variant="soft"
              @click="run('/auth/sessions/' + s.id, 'DELETE', undefined, 'Sesi dicabut')"
              >Cabut sesi</AppButton
            >
          </article>
        </template>
      </div>
    </UiState>
  </section>
</template>

<style scoped src="@/assets/dashboard.css"></style>
