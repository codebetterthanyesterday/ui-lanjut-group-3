import { computed, onMounted } from 'vue'
import { useApi } from '@/composables/useApi'

export function useSiteSettings() {
  const { data, get } = useApi()

  onMounted(() => get('/site-settings'))

  return computed(() => data.value?.data ?? {})
}
