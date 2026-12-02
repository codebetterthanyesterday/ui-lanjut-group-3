import { computed } from 'vue'
import { useApi } from './useApi'

/** Data anggota tim untuk halaman publik. */
export function useMembers() {
  const api = useApi()
  const members = computed(() => api.data.value?.data ?? [])

  function fetchMembers() {
    return api.get('/members')
  }

  return { members, loading: api.loading, error: api.error, fetchMembers }
}

export function useMember() {
  const api = useApi()
  const member = computed(() => api.data.value?.data ?? null)

  function fetchMember(slug) {
    return api.get(`/members/${encodeURIComponent(slug)}`)
  }

  return { member, loading: api.loading, error: api.error, fetchMember }
}
