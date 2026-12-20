<script setup>
import { ref, onMounted, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { apiFetch } from '@/composables/useApi'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import MemberAvatar from '@/components/MemberAvatar.vue'
import AppButton from '@/components/AppButton.vue'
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
function upload(event) {
  const file = event.target.files[0]
  if (!file) return
  const body = new FormData()
  body.append('file', file)
  event.target.value = ''
  run('/member/media', 'POST', body, 'Berkas diunggah')
}
function remove(id) {
  if (window.confirm('Hapus berkas ini secara permanen?'))
    run('/member/media/' + id, 'DELETE', undefined, 'Berkas dihapus')
}
</script>
<template>
  <h1 v-if="page !== 'dashboard' && page !== 'frame'">{{ $route.meta.title }}</h1>
  <div v-if="error" role="alert">{{ error }} <AppButton @click="load">Coba lagi</AppButton></div>
  <p v-else-if="!data" role="status">Memuat…</p>
  <template v-else-if="page === 'dashboard'">
    <section class="surface hero">
      <div class="actions">
        <MemberAvatar :member="profile" style="width: 5rem; height: 5rem" /><span
          >{{ profile.role }} · {{ profile.available ? 'Tersedia' : 'Sedang sibuk' }}</span
        >
      </div>
      <h1>Halo, {{ profile.name }}</h1>
      <p>
        {{ data.draft ? 'Ada draf yang belum terbit' : 'Profil terbit' }} · Diperbarui
        {{ date(data.updated_at) }}
      </p>
      <div class="actions">
        <AppButton to="/member/profile">Edit profil</AppButton
        ><AppButton variant="soft" :to="'/team/' + profile.slug">Lihat profil publik</AppButton>
      </div>
    </section>
    <div class="tiles">
      <article class="surface">
        <strong>{{ data.completion }}%</strong>Kelengkapan profil<progress
          :value="data.completion"
          max="100"
        />
      </article>
      <RouterLink class="surface" to="/member/projects"
        ><strong>{{ profile.project_count }}</strong
        >Proyek terbit →</RouterLink
      >
      <RouterLink class="surface" to="/member/profile"
        ><strong>{{ data.experience_count }}</strong
        >Pengalaman →</RouterLink
      >
    </div>
  </template>
  <template v-else-if="page === 'projects'">
    <p>
      Perubahan proyek langsung tampil setelah disimpan. Urutan terkecil tampil lebih dulu dalam
      kelompok yang sama.
    </p>
    <p v-if="!data.projects.length">Belum ada proyek terbit.</p>
    <form
      v-for="p in data.projects"
      :key="p.id"
      class="surface"
      @submit.prevent="run('/member/projects/' + p.id, 'PATCH', p, 'Kontribusi disimpan', () => {})"
    >
      <h2>{{ p.title }}</h2>
      <label>Kontribusi saya<input v-model="p.contribution" maxlength="255" /></label>
      <label
        >Urutan<input v-model.number="p.personal_order" type="number" min="0" max="9999" required
      /></label>
      <div class="actions">
        <span
          ><input :id="'v' + p.id" v-model="p.visible" type="checkbox" /><label :for="'v' + p.id"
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
      <label>Ringkasan<textarea v-model="proposal.summary" maxlength="2000" required /></label>
      <AppButton type="submit" :loading="busy">Kirim ke admin</AppButton>
      <p v-for="p in data.proposals" :key="p.id">
        {{ p.title }} ·
        {{ { pending: 'Menunggu', accepted: 'Disetujui', rejected: 'Ditolak' }[p.status] }}
      </p>
    </form></template
  >
  <template v-else-if="page === 'media'">
    <div class="surface">
      <label
        >Unggah gambar atau CV (maks. 2 MB)<input
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          :disabled="busy"
          @change="upload"
      /></label>
      <p>Pilih berkas dari editor profil untuk menampilkannya.</p>
      <AppButton to="/member/profile">Buka editor</AppButton>
    </div>
    <p v-if="!data.data.length">Belum ada berkas pribadi.</p>
    <div class="tiles">
      <article v-for="file in data.data" :key="file.id" class="surface">
        <img
          v-if="file.mime_type.startsWith('image/')"
          :src="file.url"
          :alt="file.alt_text || file.original_name"
        />
        <a :href="file.url" target="_blank" rel="noopener">{{ file.original_name }} ↗</a>
        <AppButton variant="danger" :disabled="busy" @click="remove(file.id)">Hapus</AppButton>
      </article>
    </div>
  </template>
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
    <form
      class="surface"
      @submit.prevent="
        run('/auth/password', 'PUT', password, 'Kata sandi diperbarui', () => {
          password = {}
          return load()
        })
      "
    >
      <h2>{{ user?.email }}</h2>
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
        {{ s.id === data.current ? 'Perangkat ini' : 'Sesi #' + s.id }} · {{ s.name }} · Terakhir
        aktif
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
</template>
