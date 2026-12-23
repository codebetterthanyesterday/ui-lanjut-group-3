import { onMounted, onUnmounted, ref } from 'vue'

/**
 * Satu langkah aktif di antara `count()` langkah (tangga cara kerja, garis waktu).
 * Saat pertama terlihat di desktop, langkah berjalan sendiri sekali sampai akhir;
 * berhenti begitu pengunjung menyentuhnya. Mati bila "kurangi gerakan" aktif.
 */
export function useWalk(root, count, interval = 1100) {
  const active = ref(0)
  let timer = 0
  let observer = null

  function stop() {
    clearInterval(timer)
    observer?.disconnect()
    observer = null
  }
  function select(index) {
    stop()
    active.value = Math.max(0, Math.min(count() - 1, index))
  }
  function onKey(event) {
    const to = {
      ArrowRight: active.value + 1,
      ArrowDown: active.value + 1,
      ArrowLeft: active.value - 1,
      ArrowUp: active.value - 1,
      Home: 0,
      End: count() - 1,
    }[event.key]
    if (to === undefined) return
    event.preventDefault()
    select(to)
    root.value?.querySelectorAll('button[data-step]')[active.value]?.focus()
  }

  onMounted(() => {
    const mq = (q) => window.matchMedia?.(q).matches
    if (mq('(prefers-reduced-motion: reduce)') || mq('(max-width: 900px)')) return
    if (typeof IntersectionObserver === 'undefined') return
    observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        observer?.disconnect()
        timer = setInterval(() => {
          if (active.value >= count() - 1) return clearInterval(timer)
          active.value += 1
        }, interval)
      },
      { threshold: 0.6 },
    )
    observer.observe(root.value)
  })
  onUnmounted(stop)

  return { active, select, onKey }
}
