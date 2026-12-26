<script setup>
/**
 * Pengelolaan tim oleh ketua: undang, batalkan, keluarkan, dan serahkan jabatan.
 * Setiap tindakan langsung berlaku; jawaban server dikirim lewat event `updated`.
 */
import { computed, onMounted, reactive, ref } from 'vue'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppModal from '@/components/AppModal.vue'
import FormField from '@/components/FormField.vue'
import FormLock from '@/components/FormLock.vue'
import MemberAvatar from '@/components/MemberAvatar.vue'
import ActionMenu from '@/components/admin/ActionMenu.vue'
import { apiFetch } from '@/composables/useApi'
import { useFormState } from '@/composables/useFormState'
import { useToast } from '@/composables/useToast'

const props = defineProps({ project: { type: Object, required: true } })
const emit = defineEmits(['updated'])

const { toast } = useToast()
const colleagues = ref(null)
const invite = reactive({ member_id: null, contribution: '' })
const errors = ref({})
const { submitting: busy, isRunning, run: track } = useFormState()
const colleaguesError = ref('')
const confirming = ref(null)

const base = computed(() => `/member/team-projects/${props.project.id}`)
const teammates = computed(() =>
  props.project.members.filter((m) => m.id !== props.project.lead?.id),
)
const candidates = computed(() => {
  const taken = props.project.members.filter((m) => m.status !== 'declined').map((m) => m.id)
  return (colleagues.value ?? []).filter((m) => !taken.includes(m.id))
})

async function loadColleagues() {
  colleaguesError.value = ''
  try {
    colleagues.value = (await apiFetch('/member/colleagues')).data
  } catch (err) {
    colleaguesError.value = err.message
  }
}
onMounted(loadColleagues)

const offered = (member) => member.id === props.project.next_lead?.id
function statusOf(member) {
  if (offered(member)) return 'Ditawari jadi ketua'
  return { invited: 'Menunggu jawaban', declined: 'Menolak' }[member.status] ?? ''
}

const run = (name, ...request) => track(name, () => sendRequest(...request))

async function sendRequest(path, method, body, message) {
  errors.value = {}
  try {
    const { data } = await apiFetch(base.value + path, { method, body })
    emit('updated', data)
    toast(message)
    return true
  } catch (err) {
    errors.value = err.fieldErrors ?? {}
    toast(err.payload?.message || err.message, { bad: true })
    return false
  }
}

async function send() {
  if (!invite.member_id) {
    errors.value = { member_id: 'Pilih anggota yang diundang.' }
    return
  }
  const body = { member_id: invite.member_id, contribution: invite.contribution.trim() || null }
  if (await run('invite', '/members', 'POST', body, 'Undangan dikirim'))
    Object.assign(invite, { member_id: null, contribution: '' })
}

const remove = (member, message) =>
  run(member.id, `/members/${member.id}`, 'DELETE', undefined, message)
const offer = (member, id, message) =>
  run(member.id, '/transfer', 'PUT', { member_id: id }, message)

const CONFIRM = {
  remove: {
    title: (name) => `Keluarkan ${name}?`,
    text: 'Namanya hilang dari proyek ini, termasuk di situs. Kamu bisa mengundangnya lagi.',
    button: 'Keluarkan',
    variant: 'danger',
    action: (member) => remove(member, 'Kontributor dikeluarkan'),
  },
  offer: {
    title: (name) => `Serahkan jabatan ke ${name}?`,
    text: 'Kamu tetap ketua sampai tawaran ini diterima. Setelah itu kamu menjadi kontributor.',
    button: 'Tawarkan',
    variant: 'primary',
    action: (member) => offer(member, member.id, 'Tawaran dikirim'),
  },
}
const dialog = computed(() => confirming.value && CONFIRM[confirming.value.kind])

async function confirm() {
  await dialog.value.action(confirming.value.member)
  confirming.value = null
}
</script>

<template>
  <div class="team">
    <ul v-if="teammates.length" class="plain-list">
      <li v-for="member in teammates" :key="member.id">
        <MemberAvatar :member="member" round class="avatar" />
        <span class="line-text">
          <b>{{ member.name }}</b>
          <small>{{ member.contribution || member.role }}</small>
          <small v-if="statusOf(member)" class="answer">{{ statusOf(member) }}</small>
        </span>
        <ActionMenu
          :label="`Aksi untuk ${member.name}`"
          :busy="isRunning(member.id)"
          :disabled="busy"
        >
          <button
            v-if="offered(member)"
            type="button"
            @click="offer(member, null, 'Tawaran dibatalkan')"
          >
            <AppIcon name="x" :size="18" />Batalkan tawaran
          </button>
          <button
            v-else-if="member.status === 'accepted'"
            type="button"
            @click="confirming = { kind: 'offer', member }"
          >
            <AppIcon name="users" :size="18" />Jadikan ketua
          </button>
          <button
            v-if="member.status === 'accepted'"
            type="button"
            class="danger"
            @click="confirming = { kind: 'remove', member }"
          >
            <AppIcon name="trash" :size="18" />Keluarkan
          </button>
          <button
            v-else-if="member.status === 'invited'"
            type="button"
            class="danger"
            @click="remove(member, 'Undangan dibatalkan')"
          >
            <AppIcon name="trash" :size="18" />Batalkan undangan
          </button>
          <button v-else type="button" @click="remove(member, 'Dihapus dari daftar')">
            <AppIcon name="trash" :size="18" />Hapus dari daftar
          </button>
        </ActionMenu>
      </li>
    </ul>

    <div v-if="candidates.length" class="invite">
      <FormLock :locked="isRunning('invite')">
        <FormField
          v-slot="{ id, invalid, describedBy }"
          label="Undang anggota"
          :error="errors.member_id"
        >
          <select
            :id="id"
            v-model="invite.member_id"
            class="inp"
            :aria-invalid="invalid"
            :aria-describedby="describedBy"
          >
            <option :value="null">Pilih anggota</option>
            <option v-for="member in candidates" :key="member.id" :value="member.id">
              {{ member.name }}
            </option>
          </select>
        </FormField>
        <FormField
          v-slot="{ id, invalid, describedBy }"
          label="Perannya di proyek"
          :error="errors.contribution"
        >
          <!-- Enter mengundang; tanpa ini formulir isi proyek di luarnya ikut terkirim. -->
          <input
            :id="id"
            v-model="invite.contribution"
            class="inp"
            maxlength="100"
            placeholder="Contoh: API dan basis data"
            :aria-invalid="invalid"
            :aria-describedby="describedBy"
            @keydown.enter.prevent="send"
          />
        </FormField>
      </FormLock>
      <AppButton
        variant="soft"
        icon="send"
        :loading="isRunning('invite')"
        :disabled="busy"
        @click="send"
        >Undang</AppButton
      >
      <p class="hint">Namanya tampil di situs setelah undangan diterima.</p>
    </div>
    <p v-else-if="colleagues" class="hint">
      Tidak ada anggota lain yang bisa diundang. Hanya anggota yang punya akun yang tampil di sini.
    </p>

    <p v-if="colleaguesError" class="hint" role="alert">
      Daftar anggota gagal dimuat.
      <button type="button" class="text-button" @click="loadColleagues">Coba lagi</button>
    </p>

    <AppModal
      :open="Boolean(dialog)"
      :title="dialog?.title(confirming.member.name)"
      :busy="busy"
      @close="confirming = null"
    >
      <p class="sb2">{{ dialog?.text }}</p>
      <template #footer>
        <AppButton variant="ghost" :disabled="busy" @click="confirming = null">Batal</AppButton>
        <AppButton :variant="dialog?.variant" :loading="busy" @click="confirm">
          {{ dialog?.button }}
        </AppButton>
      </template>
    </AppModal>
  </div>
</template>

<style scoped>
.team {
  display: grid;
  gap: var(--space-4);
}

.team li {
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 60px;
  padding: 8px 0;
}

.team li + li {
  border-top: 1px solid var(--color-line);
}

.avatar {
  flex: none;
  width: 40px;
  height: 40px;
}

.answer {
  color: var(--color-ink);
  font-weight: var(--weight-semibold);
}

.invite {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: 14px;
}

.invite > .btn {
  justify-self: start;
}

.hint {
  align-self: center;
  color: var(--color-muted);
  font-size: var(--text-sm);
}

@media (max-width: 700px) {
  .invite {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
