import { computed } from 'vue'
import { useApi } from './useApi'
import { rememberMembers } from '@/router/transition'

/** Data anggota tim untuk halaman publik. */
export function useMembers() {
  const api = useApi()
  const members = computed(() => api.data.value?.data ?? [])

  function fetchMembers() {
    return api.get('/members').then(remember)
  }

  const loaded = computed(() => api.data.value !== null)

  return {
    members,
    loading: api.loading,
    /** false sampai respons pertama berhasil diterima */
    loaded,
    error: api.error,
    fetchMembers,
  }
}

export function useMember() {
  const api = useApi()
  const member = computed(() => api.data.value?.data ?? null)

  function fetchMember(slug) {
    return api.get(`/members/${encodeURIComponent(slug)}`).then(remember)
  }

  return { member, loading: api.loading, error: api.error, fetchMember }
}

// Catat nama & warna pita untuk tirai perpindahan halaman.
function remember(payload) {
  rememberMembers(payload?.data)
  return payload
}
