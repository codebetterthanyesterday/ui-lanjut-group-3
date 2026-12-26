import { computed, ref } from 'vue'

/**
 * Status sibuk per baris daftar (Modul 4). Baris lain tetap bisa dipakai selama satu baris
 * diproses, sedangkan aksi kedua pada baris yang sama diabaikan.
 *
 *   const { isBusy, isRunning, run } = useRowActions()
 *   await run(row.id, () => remove(row.id), 'delete')
 */
export function useRowActions() {
  const active = ref(new Map())

  async function run(key, task, name = 'aksi') {
    if (active.value.has(key)) return undefined
    active.value.set(key, name)
    try {
      return await task()
    } finally {
      active.value.delete(key)
    }
  }

  return {
    anyBusy: computed(() => active.value.size > 0),
    isBusy: (key) => active.value.has(key),
    isRunning: (key, name) => active.value.get(key) === name,
    run,
  }
}
