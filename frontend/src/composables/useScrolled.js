import { onMounted, onUnmounted, ref } from 'vue'

/** true setelah halaman di-scroll melewati `offset` piksel (untuk header kaca buram). */
export function useScrolled(offset = 8) {
  const scrolled = ref(false)
  const update = () => (scrolled.value = window.scrollY > offset)

  onMounted(() => {
    update()
    window.addEventListener('scroll', update, { passive: true })
  })
  onUnmounted(() => window.removeEventListener('scroll', update))

  return { scrolled }
}
