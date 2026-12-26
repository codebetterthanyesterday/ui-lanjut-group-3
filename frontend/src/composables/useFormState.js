import { computed, ref, toValue } from 'vue'

/**
 * Status satu form (Modul 4): ada perubahan, valid, sedang dikirim, dan aksi mana yang berjalan.
 *
 *   const { submitting, isRunning, run, saveReason } = useFormState({ dirty: isDirty })
 *   <AppButton :loading="isRunning('save')" :disabled="submitting || Boolean(saveReason)"
 *     :disabled-reason="saveReason" @click="run('save', save)">Simpan</AppButton>
 *
 * `run` mengabaikan pemanggilan kedua selama aksi pertama belum selesai, jadi klik ganda tidak
 * pernah mengirim dua kali walau tombolnya belum sempat digambar ulang.
 */
export function useFormState({ dirty = true, valid = true } = {}) {
  const running = ref('')
  const submitting = computed(() => running.value !== '')
  const isDirty = computed(() => Boolean(toValue(dirty)))
  const isValid = computed(() => Boolean(toValue(valid)))
  const saveReason = computed(() => (isDirty.value ? '' : 'Belum ada perubahan untuk disimpan.'))

  async function run(name, task) {
    if (running.value) return undefined
    running.value = name
    try {
      return await task()
    } finally {
      running.value = ''
    }
  }

  return {
    running,
    submitting,
    dirty: isDirty,
    valid: isValid,
    saveReason,
    isRunning: (name) => running.value === name,
    run,
  }
}
