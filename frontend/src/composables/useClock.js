import { onMounted, onUnmounted, ref } from 'vue'

/** Jam WIB (HH.MM) yang diperbarui berkala; dipakai di header publik. */
export function formatWib(date = new Date()) {
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  })
}

export function useClock(intervalMs = 15000) {
  const time = ref(formatWib())
  let timer

  onMounted(() => {
    time.value = formatWib()
    timer = setInterval(() => (time.value = formatWib()), intervalMs)
  })
  onUnmounted(() => clearInterval(timer))

  return { time }
}
