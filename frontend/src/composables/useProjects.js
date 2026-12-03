import { computed } from 'vue'
import { useApi } from './useApi'

/** Data proyek publik (hanya yang berstatus Terbit). */
export function useProjects() {
  const api = useApi()

  const projects = computed(() => api.data.value?.data ?? [])
  const meta = computed(() => api.data.value?.meta ?? null)

  function fetchProjects(filters = {}) {
    return api.get('/projects', filters)
  }

  const loaded = computed(() => api.data.value !== null)

  return {
    projects,
    meta,
    loading: api.loading,
    /** false sampai respons pertama berhasil diterima */
    loaded,
    error: api.error,
    fetchProjects,
  }
}

export function useProject() {
  const api = useApi()
  const project = computed(() => api.data.value?.data ?? null)

  function fetchProject(slug) {
    return api.get(`/projects/${encodeURIComponent(slug)}`)
  }

  return { project, loading: api.loading, error: api.error, fetchProject }
}
