<script setup>
import { computed, nextTick, ref } from 'vue'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppModal from '@/components/AppModal.vue'
import FormField from '@/components/FormField.vue'
import UiState from '@/components/UiState.vue'
import { apiFetch } from '@/composables/useApi'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'

const props = defineProps({ member: { type: Object, required: true } })
const { user, fetchMe } = useAuth()
const { toast } = useToast()
const state = ref(null)
const loading = ref(false)
const busy = ref(false)
const email = ref('')
const loadError = ref('')
const error = ref('')
const emailError = ref('')
const confirmation = ref(null)
let confirmTrigger = null
const base = '/admin/members/' + props.member.id
const account = computed(() => state.value?.account)
const invitation = computed(() => state.value?.invitation)
const proposals = computed(() => state.value?.proposals ?? [])
const activity = computed(() => state.value?.activity ?? [])
const history = computed(() => state.value?.history ?? [])
const pending = computed(() => proposals.value.filter((p) => p.status === 'pending').length)
const isOwnEmail = computed(
  () => Boolean(user.value?.email) && email.value.toLowerCase() === user.value.email.toLowerCase(),
)
const accountStatus = computed(() =>
  account.value
    ? {
        label: account.value.active ? 'Aktif' : 'Nonaktif',
        tone: account.value.active ? 'good' : 'bad',
      }
    : invitation.value
      ? { label: 'Menunggu aktivasi', tone: 'pending' }
      : { label: 'Belum terhubung', tone: 'neutral' },
)
const inviteLabel = computed(() =>
  isOwnEmail.value
    ? 'Hubungkan akun admin saya'
    : invitation.value
      ? 'Kirim ulang undangan'
      : 'Undang anggota',
)
const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
function formatDate(value) {
  if (!value) return 'Belum pernah'
  const date = new Date(String(value).replace(' ', 'T'))
  return Number.isNaN(date.getTime()) ? value : dateFormat.format(date)
}

async function load() {
  if (loading.value) return
  loading.value = true
  loadError.value = ''
  try {
    state.value = await apiFetch(base + '/account')
    email.value = state.value.invitation?.email || props.member.email || ''
  } catch (e) {
    loadError.value = e.message
  } finally {
    loading.value = false
  }
}

function onToggle(event) {
  if (event.target.open && !busy.value) load()
}

async function send(path, body, method = 'PATCH', message = 'Perubahan disimpan') {
  if (busy.value || loading.value || loadError.value) return
  error.value = ''
  emailError.value = ''
  busy.value = true
  try {
    await apiFetch(base + path, { method, body })
    await load()
    if (path === '/invite' && state.value?.account?.role === 'admin') await fetchMe()
    toast(message)
  } catch (e) {
    emailError.value = path === '/invite' ? e.fieldErrors?.email || '' : ''
    if (!emailError.value) error.value = e.payload?.message || e.message
  } finally {
    busy.value = false
  }
}

function invite() {
  if (!email.value || busy.value) return
  send(
    '/invite',
    { email: email.value },
    'POST',
    isOwnEmail.value
      ? 'Akun admin berhasil dihubungkan.'
      : 'Undangan dibuat. Periksa email atau log lokal.',
  )
}

const accountActions = {
  disable: {
    title: 'Nonaktifkan akun?',
    text: 'Anggota tidak dapat masuk dan seluruh sesi aktif akan dicabut. Akses dapat diaktifkan kembali.',
    label: 'Nonaktifkan',
    message: 'Akun dinonaktifkan.',
    danger: true,
  },
  enable: {
    title: 'Aktifkan kembali akun?',
    text: 'Anggota dapat masuk kembali menggunakan akun ini.',
    label: 'Aktifkan',
    message: 'Akun diaktifkan kembali.',
  },
  revoke: {
    title: 'Cabut semua sesi?',
    text: 'Anggota akan keluar dari seluruh perangkat dan perlu masuk kembali.',
    label: 'Cabut semua sesi',
    message: 'Semua sesi dicabut.',
    danger: true,
  },
  reset: {
    title: 'Kirim tautan reset?',
    text: 'Permintaan pengaturan ulang kata sandi akan dikirim ke email login anggota.',
    label: 'Kirim tautan reset',
    message: 'Permintaan reset kata sandi diproses.',
  },
}

function manage(action, event) {
  if (busy.value || loading.value) return
  confirmTrigger = event.currentTarget
  confirmation.value = {
    ...accountActions[action],
    subject: account.value.email,
    path: '/account',
    body: { action },
    method: 'PATCH',
  }
}

function restore(row, event) {
  if (busy.value || loading.value) return
  confirmTrigger = event.currentTarget
  confirmation.value = {
    title: 'Pulihkan revisi profil?',
    text: 'Draf anggota saat ini akan diganti. Anggota dapat meninjau dan menerbitkannya kembali.',
    subject: formatDate(row.created_at),
    label: 'Pulihkan sebagai draf',
    message: 'Revisi dipulihkan sebagai draf.',
    path: '/revisions/' + row.id + '/restore',
    body: { version: props.member.version, draft_version: props.member.draft_version },
    method: 'POST',
  }
}

function closeConfirmation() {
  confirmation.value = null
  nextTick(() => confirmTrigger?.focus())
}

async function confirmAction() {
  const action = confirmation.value
  if (!action || busy.value) return
  closeConfirmation()
  await send(action.path, action.body, action.method, action.message)
}

function reviewProposal(proposal, status) {
  send(
    '/proposals/' + proposal.id,
    { status },
    'PATCH',
    status === 'accepted' ? 'Usulan disetujui.' : 'Usulan ditolak.',
  )
}

const proposalStatus = {
  pending: { label: 'Menunggu tinjauan', tone: 'pending' },
  accepted: { label: 'Disetujui', tone: 'good' },
  rejected: { label: 'Ditolak', tone: 'neutral' },
}
</script>

<template>
  <details class="access-panel surface" @toggle="onToggle">
    <summary class="access-summary">
      <span class="access-icon"><AppIcon name="users" :size="22" /></span>
      <span class="summary-copy">
        <strong>Kelola akses anggota</strong>
        <small>Akun, undangan, dan aktivitas anggota</small>
      </span>
      <AppIcon name="chevD" class="access-chevron" :size="20" />
    </summary>

    <div class="access-content" :aria-busy="busy || loading">
      <UiState
        :loading="loading && !state"
        :error="loadError"
        :rows="1"
        error-title="Gagal memuat akses"
        @retry="load"
      >
        <template v-if="state">
          <p v-if="error" class="access-error" role="alert">{{ error }}</p>
          <p v-if="busy || loading" class="muted" role="status">
            {{ busy ? 'Memproses perubahan…' : 'Memuat akses…' }}
          </p>

          <section class="access-account" aria-label="Akses akun">
            <div class="account-heading">
              <h3>Akun login</h3>
              <span class="status-pill" :class="accountStatus.tone">{{ accountStatus.label }}</span>
            </div>

            <form v-if="!account" class="invite-form" @submit.prevent="invite">
              <p v-if="invitation" class="invitation-note">
                <AppIcon name="clock" :size="18" />
                <span
                  >Undangan berlaku hingga <strong>{{ formatDate(invitation.expires_at) }}</strong
                  >. Mengirim ulang membatalkan tautan lama.</span
                >
              </p>
              <p v-else class="muted">Undang anggota untuk mengelola profilnya sendiri.</p>
              <FormField
                v-slot="{ id, invalid, describedBy }"
                label="Email login"
                :error="emailError"
              >
                <input
                  :id="id"
                  v-model.trim="email"
                  class="inp"
                  type="email"
                  autocomplete="email"
                  placeholder="nama@email.com"
                  maxlength="255"
                  required
                  :disabled="busy || loading"
                  :aria-invalid="invalid"
                  :aria-describedby="describedBy"
                  @input="emailError = ''"
                />
              </FormField>
              <div class="invite-actions">
                <AppButton type="submit" :loading="busy" :disabled="loading" icon="mail">{{
                  inviteLabel
                }}</AppButton>
              </div>
            </form>

            <template v-else>
              <dl class="account-meta">
                <div>
                  <dt>Email login</dt>
                  <dd>{{ account.email }}</dd>
                </div>
                <div>
                  <dt>Peran</dt>
                  <dd>{{ account.role === 'admin' ? 'Admin' : 'Anggota' }}</dd>
                </div>
                <div>
                  <dt>Login terakhir</dt>
                  <dd>{{ formatDate(account.last_login_at) }}</dd>
                </div>
              </dl>
              <div v-if="account.role === 'member'" class="account-actions">
                <AppButton
                  v-if="account.active"
                  size="sm"
                  variant="soft"
                  icon="mail"
                  :disabled="busy || loading"
                  @click="manage('reset', $event)"
                  >Kirim tautan reset</AppButton
                >
                <AppButton
                  size="sm"
                  variant="soft"
                  icon="logout"
                  :disabled="busy || loading"
                  @click="manage('revoke', $event)"
                  >Cabut semua sesi</AppButton
                >
                <AppButton
                  size="sm"
                  :variant="account.active ? 'danger' : 'primary'"
                  :icon="account.active ? 'x' : 'check'"
                  :disabled="busy || loading"
                  @click="manage(account.active ? 'disable' : 'enable', $event)"
                  >{{ account.active ? 'Nonaktifkan' : 'Aktifkan' }}</AppButton
                >
              </div>
              <AppButton
                v-else-if="account.email === user?.email"
                size="sm"
                variant="soft"
                iconRight="arrowR"
                to="/member"
                >Portal saya</AppButton
              >
            </template>
          </section>

          <div class="access-sections">
            <details class="access-disclosure">
              <summary>
                <AppIcon name="grid" :size="19" />
                <span>Usulan proyek</span>
                <small v-if="pending" class="pending-count">{{ pending }} menunggu</small>
                <small v-else>{{ proposals.length }}</small>
                <AppIcon name="chevD" class="access-chevron" :size="18" />
              </summary>
              <div class="disclosure-body">
                <p v-if="!proposals.length" class="muted">Belum ada usulan proyek.</p>
                <article v-for="p in proposals" :key="p.id" class="proposal">
                  <div class="proposal-title">
                    <h4>{{ p.title }}</h4>
                    <span
                      v-if="proposalStatus[p.status]"
                      class="status-pill"
                      :class="proposalStatus[p.status].tone"
                      >{{ proposalStatus[p.status].label }}</span
                    >
                  </div>
                  <p class="muted">{{ p.summary }}</p>
                  <div v-if="p.status === 'pending'" class="row-actions">
                    <AppButton
                      size="sm"
                      icon="check"
                      :disabled="busy || loading"
                      @click="reviewProposal(p, 'accepted')"
                      >Setujui</AppButton
                    >
                    <AppButton
                      size="sm"
                      variant="ghost"
                      :disabled="busy || loading"
                      @click="reviewProposal(p, 'rejected')"
                      >Tolak</AppButton
                    >
                  </div>
                  <AppButton
                    v-else-if="p.status === 'accepted'"
                    size="sm"
                    variant="soft"
                    icon="plus"
                    to="/admin/projects/new"
                    >Buat proyek</AppButton
                  >
                </article>
              </div>
            </details>

            <details class="access-disclosure">
              <summary>
                <AppIcon name="clock" :size="19" />
                <span>Aktivitas terbaru</span><small>{{ activity.length }}</small>
                <AppIcon name="chevD" class="access-chevron" :size="18" />
              </summary>
              <div class="disclosure-body">
                <p v-if="!activity.length" class="muted">Belum ada aktivitas akun.</p>
                <ul v-else class="record-list">
                  <li v-for="row in activity" :key="row.id">
                    <strong>{{ row.action }}</strong>
                    <small>{{ formatDate(row.created_at) }}</small>
                  </li>
                </ul>
              </div>
            </details>

            <details class="access-disclosure">
              <summary>
                <AppIcon name="history" :size="19" />
                <span>Riwayat profil</span><small>{{ history.length }}</small>
                <AppIcon name="chevD" class="access-chevron" :size="18" />
              </summary>
              <div class="disclosure-body">
                <p v-if="!history.length" class="muted">Belum ada revisi profil.</p>
                <ul v-else class="record-list">
                  <li v-for="row in history" :key="row.id" class="revision">
                    <strong>{{ formatDate(row.created_at) }}</strong>
                    <AppButton
                      size="sm"
                      variant="soft"
                      icon="history"
                      :disabled="busy || loading"
                      @click="restore(row, $event)"
                      >Pulihkan sebagai draf</AppButton
                    >
                  </li>
                </ul>
              </div>
            </details>
          </div>
        </template>
      </UiState>
    </div>

    <AppModal
      :open="Boolean(confirmation)"
      :title="confirmation?.title || ''"
      @close="closeConfirmation"
    >
      <p class="sb2">
        <strong>{{ confirmation?.subject }}</strong>
      </p>
      <p class="sb2">{{ confirmation?.text }}</p>
      <template #footer>
        <AppButton variant="ghost" @click="closeConfirmation">Batal</AppButton>
        <AppButton :variant="confirmation?.danger ? 'danger' : 'primary'" @click="confirmAction">{{
          confirmation?.label
        }}</AppButton>
      </template>
    </AppModal>
  </details>
</template>

<style scoped>
.access-panel {
  min-width: 0;
  background: var(--glass-surface);
  border: 1px solid var(--glass-edge);
  border-radius: var(--radius-2xl);
  box-shadow: var(--glass-shadow);
  overflow-wrap: anywhere;
}

summary {
  cursor: pointer;
  list-style: none;
  min-width: 0;
}
summary::-webkit-details-marker {
  display: none;
}
summary:focus-visible {
  outline: 2px solid var(--color-ink);
  outline-offset: -3px;
  border-radius: var(--radius-lg);
}
.access-summary {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-4) var(--space-5);
  border-radius: var(--radius-2xl);
}
.access-summary:hover,
.access-disclosure > summary:hover {
  background: color-mix(in srgb, var(--color-surface-2) 45%, transparent);
}
.access-icon {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: var(--radius-lg);
  background: color-mix(in srgb, var(--color-accent-blue) 28%, var(--color-surface));
}
.summary-copy {
  display: grid;
  gap: 2px;
}
.summary-copy strong {
  font-size: var(--text-md);
}
.summary-copy small,
.muted,
.record-list small,
.account-meta dt {
  color: var(--color-muted);
  font-size: var(--text-sm);
}
.access-chevron {
  color: var(--color-muted);
  transition: transform var(--duration-fast);
}
details[open] > summary > .access-chevron {
  transform: rotate(180deg);
}
.access-content {
  padding: var(--space-4) var(--space-5) var(--space-5);
  border-top: 1px solid var(--color-line);
  display: grid;
  gap: var(--space-4);
  min-width: 0;
}
.access-account,
.invite-form {
  display: grid;
  gap: var(--space-3);
  min-width: 0;
}
.account-heading,
.proposal-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--space-2);
}
.account-heading h3 {
  font-size: var(--text-md);
}
.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: var(--radius-pill);
  font-weight: var(--weight-semibold);
  font-size: var(--text-xs);
  background: var(--color-surface-2);
  color: var(--color-muted);
}
.status-pill.good {
  background: var(--color-success-bg);
  color: var(--color-success);
}
.status-pill.bad {
  background: var(--color-danger-bg);
  color: var(--color-danger);
}
.status-pill.pending,
.pending-count {
  background: color-mix(in srgb, var(--color-accent-lime) 27%, var(--color-surface-2));
  color: var(--color-ink);
}
.invitation-note,
.access-error {
  padding: var(--space-3);
  border-radius: var(--radius-lg);
  font-size: var(--text-sm);
}
.invitation-note {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  background: var(--color-surface-2);
}
.invitation-note svg {
  flex-shrink: 0;
}
.access-error {
  background: var(--color-danger-bg);
  color: var(--color-danger);
}
.account-meta {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 145px), 1fr));
  gap: var(--space-3);
  margin: 0;
  padding: var(--space-3);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-lg);
}
.account-meta > div {
  min-width: 0;
}
.account-meta dd {
  margin: 4px 0 0;
  font-weight: var(--weight-semibold);
}
.account-meta > div:first-child {
  grid-column: 1 / -1;
}
.account-actions,
.invite-actions,
.row-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  align-items: center;
}
.invite-actions {
  justify-content: flex-end;
}
.access-content :deep(.btn) {
  max-width: 100%;
  white-space: normal;
  text-align: center;
}
.access-sections {
  display: grid;
  border-top: 1px solid var(--color-line);
}
.access-disclosure + .access-disclosure {
  border-top: 1px solid var(--color-line);
}
.access-disclosure > summary {
  display: grid;
  grid-template-columns: 20px minmax(0, 1fr) auto 18px;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-1);
  font-weight: var(--weight-semibold);
  border-radius: var(--radius-md);
}
.access-disclosure > summary small {
  color: var(--color-muted);
  font-size: var(--text-xs);
}
.access-disclosure > summary .pending-count {
  color: var(--color-ink);
  padding: 3px 7px;
  border-radius: var(--radius-pill);
}
.disclosure-body {
  padding: 0 var(--space-1) var(--space-3);
  display: grid;
  gap: var(--space-3);
  min-width: 0;
}
.proposal {
  display: grid;
  gap: var(--space-2);
  padding: var(--space-3);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-lg);
}
.proposal > .btn {
  justify-self: start;
}
.record-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
}
.record-list li {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding: var(--space-2) 0;
}
.record-list li + li {
  border-top: 1px solid var(--color-line);
}
.record-list li.revision {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--space-2);
}
@media (max-width: 600px) {
  .access-summary {
    padding: var(--space-3);
  }
  .access-content {
    padding: var(--space-3);
  }
  .account-actions,
  .invite-actions {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }
  .access-disclosure > summary {
    font-size: var(--text-sm);
  }
  .record-list li.revision .btn {
    width: 100%;
  }
}
@media (prefers-reduced-motion: reduce) {
  .access-chevron {
    transition: none;
  }
}
</style>
