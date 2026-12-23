import { onBeforeUnmount, onMounted, ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'

/** Tahan pengguna yang meninggalkan halaman selagi `isDirty` bernilai true. */
export function useLeaveGuard(isDirty) {
  const asking = ref(false)
  let resolve = null

  onBeforeRouteLeave(() => {
    if (!isDirty.value) return true
    asking.value = true
    return new Promise((done) => (resolve = done))
  })

  function answer(leave) {
    asking.value = false
    resolve?.(leave)
    resolve = null
  }

  function onUnload(event) {
    if (isDirty.value) event.preventDefault()
  }
  onMounted(() => window.addEventListener('beforeunload', onUnload))
  onBeforeUnmount(() => window.removeEventListener('beforeunload', onUnload))

  return { asking, answer }
}
