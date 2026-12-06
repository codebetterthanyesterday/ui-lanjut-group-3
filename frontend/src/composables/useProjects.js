import { computed, ref, shallowRef, watch } from 'vue'
import { apiFetch, useApi } from './useApi'
import { rememberProjects } from '@/router/transition'

function normalizeText(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
}

function isFeatured(project) {
  return Boolean(project?.featured ?? project?.is_featured)
}

function sameProject(a, b) {
  if (a?.id != null && b?.id != null) return a.id === b.id
  return Boolean(a?.slug && b?.slug && a.slug === b.slug)
}

function matchesSearch(project, query) {
  const needle = normalizeText(query)
  if (!needle) return true
  const stackText = Array.isArray(project?.stack) ? project.stack.join(' ') : ''
  const haystack = [project?.title, project?.summary, project?.client, project?.category, stackText]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  return haystack.includes(needle)
}

function toCategorySlug(name) {
  return normalizeText(name)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function matchesCategory(project, selectedCategory) {
  const target = normalizeText(selectedCategory)
  if (!target || target === 'all' || target === 'semua') return true
  const slug = project?.category_slug
    ? normalizeText(project.category_slug)
    : toCategorySlug(project?.category)
  return slug === target || normalizeText(project?.category) === target
}

function matchesStatus(project, selectedStatus) {
  const target = normalizeText(selectedStatus)
  if (!target || target === 'all' || target === 'semua') return true
  return normalizeText(project?.status) === target
}

function compareTitle(a, b) {
  return String(a?.title ?? '').localeCompare(String(b?.title ?? ''), 'id')
}

function compareYearDesc(a, b) {
  return (Number(b?.year) || 0) - (Number(a?.year) || 0)
}

function compareProjects(a, b, sortBy) {
  switch (sortBy) {
    case 'newest':
    case 'year-desc':
      return (
        compareYearDesc(a, b) ||
        String(b?.published_at ?? b?.created_at ?? '').localeCompare(
          String(a?.published_at ?? a?.created_at ?? ''),
        ) ||
        compareTitle(a, b)
      )
    case 'oldest':
    case 'year-asc':
      return (Number(a?.year) || 0) - (Number(b?.year) || 0) || compareTitle(a, b)
    case 'title':
    case 'title-asc':
      return compareTitle(a, b)
    case 'title-desc':
      return compareTitle(b, a)
    case 'featured':
    default:
      return (
        Number(isFeatured(b)) - Number(isFeatured(a)) ||
        compareYearDesc(a, b) ||
        (Number(a?.sort_order) || 0) - (Number(b?.sort_order) || 0) ||
        compareTitle(a, b)
      )
  }
}

function upsertProject(list, item) {
  if (!item) return list
  const index = list.findIndex((p) => sameProject(p, item))
  if (index === -1) return [item, ...list]
  const next = [...list]
  next[index] = { ...next[index], ...item }
  return next
}

/**
 * State, filter/urutan reaktif, pengambilan data publik & admin,
 * serta operasi CRUD proyek lewat useApi().
 */
export function useProjects() {
  const listApi = useApi()
  const detailApi = useApi()
  const mutationApi = useApi()

  // State data proyek lokal yang selalu tersinkron dengan respons daftar terbaru
  // dan ikut diperbarui secara reaktif setelah operasi CRUD berhasil.
  const items = shallowRef([])
  watch(
    listApi.data,
    (payload) => {
      items.value = Array.isArray(payload?.data) ? payload.data : []
    },
    { flush: 'sync' },
  )

  const projects = computed(() => items.value)
  const meta = computed(() => listApi.data.value?.meta ?? null)
  const loaded = computed(() => listApi.data.value !== null)
  const currentProject = computed(() => detailApi.data.value?.data ?? null)

  // State filter & pengurutan reaktif untuk halaman katalog publik maupun CMS admin.
  const search = ref('')
  const category = ref('all')
  const status = ref('all')
  const featuredOnly = ref(false)
  const sortBy = ref('featured')

  const filteredProjects = computed(() =>
    items.value.filter(
      (project) =>
        matchesSearch(project, search.value) &&
        matchesCategory(project, category.value) &&
        matchesStatus(project, status.value) &&
        (!featuredOnly.value || isFeatured(project)),
    ),
  )

  const sortedProjects = computed(() =>
    [...filteredProjects.value].sort((a, b) => compareProjects(a, b, sortBy.value)),
  )

  const featuredProjects = computed(() => items.value.filter((project) => isFeatured(project)))

  const categories = computed(() => {
    const map = new Map()
    for (const project of items.value) {
      const name = project?.category
      const slug = project?.category_slug || toCategorySlug(name)
      if (!name && !slug) continue
      const key = slug || name
      const entry = map.get(key)
      if (entry) entry.count += 1
      else map.set(key, { slug: key, name: name || slug, count: 1 })
    }
    return [...map.values()]
  })

  const statusCounts = computed(() => {
    const counts = { all: items.value.length, published: 0, draft: 0, archived: 0 }
    for (const project of items.value) {
      if (project?.status && Object.hasOwn(counts, project.status)) {
        counts[project.status] += 1
      }
    }
    return counts
  })

  function resetFilters() {
    search.value = ''
    category.value = 'all'
    status.value = 'all'
    featuredOnly.value = false
    sortBy.value = 'featured'
  }

  // ---------- Pengambilan data ----------

  function fetchProjects(filters = {}) {
    return listApi.get('/projects', filters).then(remember)
  }

  function fetchAdminProjects(filters = {}) {
    return listApi.get('/admin/projects', filters).then(remember)
  }

  function fetchAdminProject(id) {
    return detailApi.get(`/admin/projects/${encodeURIComponent(id)}`).then(remember)
  }

  // ---------- Operasi CRUD admin (Epic E3) ----------

  async function createProject(payload) {
    const result = await mutationApi.post('/admin/projects', payload)
    if (!result?.data) return null
    items.value = upsertProject(items.value, result.data)
    remember(result)
    resetProjectCount()
    return result.data
  }

  async function updateProject(id, payload) {
    const result = await mutationApi.put(`/admin/projects/${encodeURIComponent(id)}`, payload)
    if (!result?.data) return null
    items.value = upsertProject(items.value, result.data)
    remember(result)
    resetProjectCount()
    return result.data
  }

  async function patchProject(id, payload) {
    const result = await mutationApi.patch(`/admin/projects/${encodeURIComponent(id)}`, payload)
    if (!result?.data) return null
    items.value = upsertProject(items.value, result.data)
    remember(result)
    resetProjectCount()
    return result.data
  }

  function updateProjectStatus(id, nextStatus) {
    return patchProject(id, { status: nextStatus })
  }

  function toggleProjectFeatured(id, nextFeatured) {
    const current = items.value.find((project) => project.id === id)
    const value = nextFeatured ?? !isFeatured(current)
    return patchProject(id, { is_featured: Boolean(value) })
  }

  async function deleteProject(id) {
    await mutationApi.del(`/admin/projects/${encodeURIComponent(id)}`)
    if (mutationApi.error.value) return false
    items.value = items.value.filter((project) => project.id !== id)
    resetProjectCount()
    return true
  }

  function removeLocalProject(id) {
    const index = items.value.findIndex((project) => project.id === id)
    if (index === -1) return null
    const removed = items.value[index]
    items.value = items.value.filter((project) => project.id !== id)
    return { project: removed, index }
  }

  function restoreLocalProject(project, index = 0) {
    if (!project || items.value.some((item) => sameProject(item, project))) return
    const next = [...items.value]
    const safeIndex = Math.max(0, Math.min(index, next.length))
    next.splice(safeIndex, 0, project)
    items.value = next
  }

  function setLocalProjectOrder(orderedFeatured) {
    const orderedIds = orderedFeatured.map((p) => p.id)
    const idSet = new Set(orderedIds)
    const rest = items.value.filter((project) => !idSet.has(project.id))
    const reordered = orderedFeatured.map((project, index) => ({
      ...project,
      sort_order: index,
    }))
    items.value = [...reordered, ...rest]
  }

  async function reorderProjects(orderedIds) {
    const result = await mutationApi.patch('/admin/projects/reorder', { ids: orderedIds })
    if (!result?.data) return null
    const updatedMap = new Map(result.data.map((item) => [item.id, item]))
    const reordered = orderedIds
      .map((id, index) => {
        const existing = items.value.find((p) => p.id === id)
        const fresh = updatedMap.get(id)
        if (!existing && !fresh) return null
        return { ...existing, ...fresh, sort_order: index }
      })
      .filter(Boolean)
    const idSet = new Set(orderedIds)
    const rest = items.value.filter((project) => !idSet.has(project.id))
    items.value = [...reordered, ...rest]
    remember(result)
    resetProjectCount()
    return result.data
  }

  return {
    // State data & metadata
    projects,
    meta,
    currentProject,

    // State loading & error (baca daftar, baca detail, dan mutasi CRUD)
    loading: listApi.loading,
    /** false sampai respons pertama berhasil diterima */
    loaded,
    error: listApi.error,
    loadingDetail: detailApi.loading,
    detailError: detailApi.error,
    saving: mutationApi.loading,
    saveError: mutationApi.error,
    fieldErrors: mutationApi.fieldErrors,

    // State filter & computed turunan
    search,
    category,
    status,
    featuredOnly,
    sortBy,
    filteredProjects,
    sortedProjects,
    featuredProjects,
    categories,
    statusCounts,
    resetFilters,

    // Pengambilan data
    fetchProjects,
    fetchAdminProjects,
    fetchAdminProject,

    // CRUD admin
    createProject,
    updateProject,
    patchProject,
    updateProjectStatus,
    toggleProjectFeatured,
    deleteProject,
    removeLocalProject,
    restoreLocalProject,
    setLocalProjectOrder,
    reorderProjects,
  }
}

export function useProject() {
  const api = useApi()
  const project = computed(() => api.data.value?.data ?? null)
  const loaded = computed(() => api.data.value !== null)

  function fetchProject(slug) {
    return api.get(`/projects/${encodeURIComponent(slug)}`).then(remember)
  }

  return { project, loading: api.loading, loaded, error: api.error, fetchProject }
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
