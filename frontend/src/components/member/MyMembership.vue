<script setup>
/** Keanggotaan sendiri di proyek orang lain: jawab undangan atau tawaran ketua, koreksi peran, keluar. */
import { computed, ref, watch } from 'vue'
import AppButton from '@/components/AppButton.vue'
import AppModal from '@/components/AppModal.vue'
import FormField from '@/components/FormField.vue'
import FormLock from '@/components/FormLock.vue'
import { apiFetch } from '@/composables/useApi'
import { useFormState } from '@/composables/useFormState'
import { useToast } from '@/composables/useToast'

const props = defineProps({
  project: { type: Object, required: true },
  contribution: { type: String, default: '' },
})
/** `changed`: muat ulang proyek. `left`: proyek ini tidak bisa dibuka lagi. */
const emit = defineEmits(['changed', 'left'])

const { toast } = useToast()
const text = ref('')
const errors = ref({})
const leaving = ref(false)

watch(
  () => props.contribution,
  (value) => (text.value = value),
  { immediate: true },
)
const {
  submitting: busy,
  isRunning,
  run: track,
  saveReason,
} = useFormState({ dirty: () => text.value.trim() !== props.contribution })
const invited = computed(() => props.project.my_status === 'invited')
const leadName = computed(() => props.project.lead?.name ?? 'Admin')
const role = () => text.value.trim() || null

const run = (name, ...request) => track(name, () => send(...request))

async function send(path, method, body, message, event = 'changed') {
  errors.value = {}
  try {
    await apiFetch(path, { method, body })
    toast(message)
    emit(event)
  } catch (err) {
    errors.value = err.fieldErrors ?? {}
    toast(err.payload?.message || err.message, { bad: true })
    // Undangan atau tawarannya sudah dibatalkan: tampilkan keadaan terbaru.
    if (err.status === 409) emit('changed')
  } finally {
    leaving.value = false
  }
}

const base = computed(() => `/member/team-projects/${props.project.id}`)
const accept = () =>
  run(
    'accept',
    base.value + '/membership',
    'POST',
    { accept: true, contribution: role() },
    'Kamu masuk tim proyek ini',
  )
const decline = () =>
  run('decline', base.value + '/membership', 'POST', { accept: false }, 'Undangan ditolak', 'left')
const answerOffer = (yes) =>
  run(
    yes ? 'take-lead' : 'refuse-lead',
    base.value + '/transfer',
    'POST',
    { accept: yes },
    yes ? 'Kamu sekarang ketua proyek ini' : 'Tawaran ditolak',
  )
const save = () =>
  !saveReason.value &&
  run(
    'save',
    `/member/projects/${props.project.id}`,
    'PATCH',
    { contribution: role() },
    'Kontribusi disimpan',
  )
const leave = () =>
  run('leave', base.value + '/membership', 'DELETE', undefined, 'Kamu keluar dari proyek', 'left')
</script>

<template>
  <div class="leaf membership">
    <div v-if="project.is_next_lead" class="offer">
      <p>
        <b>{{ leadName }} menawarimu jabatan ketua.</b>
        Ketua mengelola isi dan tim, lalu mengajukan proyek ke admin.
      </p>
      <div class="acts">
        <AppButton
          variant="ghost"
          :loading="isRunning('refuse-lead')"
          :disabled="busy"
          @click="answerOffer(false)"
          >Tolak</AppButton
        >
        <AppButton
          icon="check"
          :loading="isRunning('take-lead')"
          :disabled="busy"
          @click="answerOffer(true)"
          >Jadi ketua</AppButton
        >
      </div>
    </div>

    <form novalidate @submit.prevent="invited ? accept() : save()">
      <p v-if="invited">
        <b>{{ leadName }} mengundangmu ke proyek ini.</b>
        Namamu tampil di situs setelah kamu menerima.
      </p>
      <p v-else>Kamu kontributor. Isi proyek ini dikelola {{ project.lead?.name ?? 'admin' }}.</p>
      <FormLock :locked="busy">
        <FormField
          v-slot="{ id, invalid, describedBy }"
          label="Kontribusi saya"
          :hint="invited ? 'Koreksi bila belum tepat' : ''"
          :error="errors.contribution"
        >
          <input
            :id="id"
            v-model="text"
            class="inp"
            maxlength="100"
            placeholder="Contoh: Frontend dan integrasi API"
            :aria-invalid="invalid"
            :aria-describedby="describedBy"
          />
        </FormField>
      </FormLock>
      <div v-if="invited" class="acts">
        <AppButton variant="ghost" :loading="isRunning('decline')" :disabled="busy" @click="decline"
          >Tolak</AppButton
        >
        <AppButton type="submit" icon="check" :loading="isRunning('accept')" :disabled="busy"
          >Terima undangan</AppButton
        >
      </div>
      <div v-else class="acts">
        <AppButton variant="ghost" :disabled="busy" @click="leaving = true">
          Keluar dari proyek
        </AppButton>
        <AppButton
          type="submit"
          variant="soft"
          :loading="isRunning('save')"
          :disabled="busy || Boolean(saveReason)"
          :disabled-reason="saveReason"
        >
          Simpan kontribusi
        </AppButton>
      </div>
    </form>

    <AppModal :open="leaving" title="Keluar dari proyek ini?" :busy="busy" @close="leaving = false">
      <p class="sb2">
        Namamu hilang dari proyek ini, termasuk di situs. Untuk kembali, kamu perlu diundang lagi.
      </p>
      <template #footer>
        <AppButton variant="ghost" :disabled="busy" @click="leaving = false">Batal</AppButton>
        <AppButton variant="danger" :loading="busy" @click="leave">Keluar</AppButton>
      </template>
    </AppModal>
  </div>
</template>

<style scoped>
.membership {
  margin-bottom: var(--space-4);
}

.membership > * {
  display: grid;
  gap: 14px;
  padding: 18px 22px;
}

.offer {
  border-bottom: 1px solid var(--color-line);
}

.acts {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6px;
}
</style>
