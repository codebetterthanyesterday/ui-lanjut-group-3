import { computed, reactive } from 'vue'

/**
 * Keadaan buka-tutup bagian editor (Modul 4).
 * @param {string[] | () => string[]} keys kunci semua bagian
 * @param {string[]} initial bagian yang terbuka sejak awal
 */
export function useSections(keys, initial = []) {
  const list = () => (typeof keys === 'function' ? keys() : keys)
  const open = reactive(Object.fromEntries(initial.map((key) => [key, true])))
  const allOpen = computed(() => list().every((key) => open[key]))

  /** Buka satu atau beberapa bagian, mis. yang berisi galat validasi. */
  function reveal(...targets) {
    for (const key of targets) open[key] = true
  }

  function toggleAll() {
    const next = !allOpen.value
    for (const key of list()) open[key] = next
  }

  return { open, allOpen, reveal, toggleAll }
}
