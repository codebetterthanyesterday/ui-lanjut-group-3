<script setup>
import { ref } from 'vue'
import AppButton from '@/components/AppButton.vue'
import { apiFetch } from '@/composables/useApi'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import '@/assets/portal.css'
const props = defineProps({ member: { type: Object, required: true } })
const { user, fetchMe } = useAuth(),
  { toast } = useToast()
const state = ref(null),
  busy = ref(false),
  email = ref(''),
  error = ref('')
const base = '/admin/members/' + props.member.id
async function load() {
  try {
    state.value = await apiFetch(base + '/account')
    email.value = state.value.invitation?.email || props.member.email || ''
  } catch (e) {
    error.value = e.message
  }
}

async function send(path, body, method = 'PATCH') {
  if (busy.value) return
  error.value = ''
  busy.value = true
  try {
    await apiFetch(base + path, { method, body })
    await load()
    if (path === '/invite' && state.value?.account?.role === 'admin') await fetchMe()
    toast(
      path === '/invite' && state.value?.invitation
        ? 'Undangan dibuat. Periksa email atau log lokal.'
        : 'Perubahan disimpan',
    )
  } catch (e) {
    error.value = e.payload?.message || e.message
  } finally {
    busy.value = false
  }
}
function restore(id) {
  if (
    window.confirm(
      'Ganti draf anggota dengan revisi ini? Anggota dapat meninjau dan menerbitkannya.',
    )
  )
    send(
      '/revisions/' + id + '/restore',
      { version: props.member.version, draft_version: props.member.draft_version },
      'POST',
    )
}
function manage(action) {
  if (window.confirm('Lanjutkan tindakan pada akun ' + state.value.account.email + '?'))
    send('/account', { action })
}
</script>
<template>
  <details class="portal" @toggle="$event.target.open && load()">
    <summary>Kelola akses anggota</summary>
    <div class="surface">
      <p v-if="error" role="alert">{{ error }}</p>
      <template v-if="state">
        <form
          v-if="!state.account"
          class="stack"
          @submit.prevent="send('/invite', { email }, 'POST')"
        >
          <label>Email login<input v-model.trim="email" type="email" required /></label>
          <p v-if="state.invitation">
            Undangan berlaku hingga {{ state.invitation.expires_at }}. Mengirim ulang membatalkan
            tautan lama.
          </p>
          <AppButton type="submit" :loading="busy">{{
            email === user?.email
              ? 'Hubungkan akun admin saya'
              : state.invitation
                ? 'Kirim ulang undangan'
                : 'Undang anggota'
          }}</AppButton>
        </form>
        <template v-else>
          <p>{{ state.account.email }} · {{ state.account.active ? 'Aktif' : 'Nonaktif' }}</p>
          <div v-if="state.account.role === 'member'" class="actions">
            <AppButton
              :disabled="busy"
              @click="manage(state.account.active ? 'disable' : 'enable')"
              >{{ state.account.active ? 'Nonaktifkan' : 'Aktifkan' }}</AppButton
            >
            <AppButton variant="soft" @click="manage('revoke')">Cabut semua sesi</AppButton>
            <AppButton v-if="state.account.active" variant="soft" @click="manage('reset')"
              >Kirim tautan reset</AppButton
            >
          </div>
          <AppButton v-else-if="state.account.email === user?.email" to="/member"
            >Portal saya</AppButton
          >
        </template>
        <article v-for="p in state.proposals" :key="p.id">
          <h3>{{ p.title }}</h3>
          <p>{{ p.summary }}</p>
          <div v-if="p.status === 'pending'" class="actions">
            <AppButton @click="send('/proposals/' + p.id, { status: 'accepted' })"
              >Setujui</AppButton
            ><AppButton variant="ghost" @click="send('/proposals/' + p.id, { status: 'rejected' })"
              >Tolak</AppButton
            >
          </div>
          <AppButton v-else-if="p.status === 'accepted'" to="/admin/projects/new"
            >Buat proyek dari usulan yang disetujui</AppButton
          >
          <p v-else>Ditolak</p>
        </article>
        <details>
          <summary>Aktivitas terbaru</summary>
          <p v-for="row in state.activity" :key="row.id">{{ row.created_at }} · {{ row.action }}</p>
        </details>
        <details>
          <summary>Riwayat profil</summary>
          <div v-for="row in state.history" :key="row.id" class="actions">
            {{ row.created_at
            }}<AppButton variant="soft" @click="restore(row.id)">Pulihkan sebagai draf</AppButton>
          </div>
        </details>
      </template>
    </div>
  </details>
</template>
