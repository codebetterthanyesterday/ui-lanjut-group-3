import { computed, ref } from 'vue'
import { apiFetch, useApi } from './useApi'
import { rememberProjects } from '@/router/transition'

/** Data proyek publik (hanya yang berstatus Terbit). */
export function useProjects() {
  const api = useApi()

  const projects = computed(() => api.data.value?.data ?? [])
  const meta = computed(() => api.data.value?.meta ?? null)

  function fetchProjects(filters = {}) {
    return api.get('/projects', filters).then(remember)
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
    return api.get(`/projects/${encodeURIComponent(slug)}`).then(remember)
  }

  return { project, loading: api.loading, error: api.error, fetchProject }
}

// Jumlah karya terbit, dibagi ke navbar ("Karya⁶") dan Beranda ("Semua karya (6)").
// Singleton: diambil sekali per kunjungan, null bila belum ada / API gagal (angka disembunyikan).
const projectCount = ref(null)
let countRequest = null

export function useProjectCount() {
  function loadProjectCount() {
    countRequest ??= apiFetch('/projects')
      .then((payload) => {
        projectCount.value = payload?.meta?.total ?? payload?.data?.length ?? null
        remember(payload)
      })
      .catch(() => {
        countRequest = null
      })
    return countRequest
  }

  return { projectCount, loadProjectCount }
}

/** Hanya untuk test: kosongkan cache jumlah karya. */
export function resetProjectCount() {
  projectCount.value = null
  countRequest = null
}

// Catat judul & warna proyek untuk tirai perpindahan halaman.
function remember(payload) {
  rememberProjects(payload?.data)
  return payload
}
