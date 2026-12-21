import { computed, effectScope, getCurrentInstance, ref, shallowRef, watch } from 'vue'
import { authToken, useApi } from './useApi'
import { rememberMembers } from '@/router/transition'

export const MEMBER_ROLES = [
  { value: 'frontend', label: 'Frontend', defaultRole: 'Frontend Developer' },
  { value: 'backend', label: 'Backend', defaultRole: 'Backend Developer' },
  { value: 'uiux', label: 'UI/UX', defaultRole: 'UI/UX Designer' },
  { value: 'fullstack', label: 'Fullstack', defaultRole: 'Fullstack Developer' },
  { value: 'qa', label: 'QA & DevOps', defaultRole: 'QA & DevOps' },
]

export const MEMBER_TONES = [
  { value: 'blue', label: 'Biru' },
  { value: 'sage', label: 'Sage' },
  { value: 'lime', label: 'Lime' },
]

export function getSkillName(skill) {
  if (typeof skill === 'string') return skill
  if (Array.isArray(skill)) return String(skill[0] ?? '')
  return String(skill?.name ?? '')
}

function normalizeText(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
}

function sameMember(a, b) {
  if (a?.id != null && b?.id != null) return a.id === b.id
  return Boolean(a?.slug && b?.slug && a.slug === b.slug)
}

function matchesSearch(member, query) {
  const needle = normalizeText(query)
  if (!needle) return true
  const skillsText = Array.isArray(member?.skills)
    ? member.skills.map(getSkillName).filter(Boolean).join(' ')
    : ''
  const haystack = [member?.name, member?.role, member?.bio, member?.city, skillsText]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  return haystack.includes(needle)
}

function matchesRole(member, selectedRole) {
  const target = normalizeText(selectedRole)
  if (!target || target === 'all' || target === 'semua') return true
  return normalizeText(member?.role_key) === target
}

function matchesAvailability(member, availableOnly, availability) {
  const isAvailable = Boolean(member?.available)
  if (availableOnly && !isAvailable) return false
  if (availability === 'available') return isAvailable
  if (availability === 'busy') return !isAvailable
  return true
}

function compareName(a, b) {
  return String(a?.name ?? '').localeCompare(String(b?.name ?? ''), 'id')
}

function compareOrder(a, b) {
  const orderA = a?.sort_order ?? Number.MAX_SAFE_INTEGER
  const orderB = b?.sort_order ?? Number.MAX_SAFE_INTEGER
  return orderA - orderB || compareName(a, b)
}

function compareMembers(a, b, sortBy) {
  switch (sortBy) {
    case 'name-asc':
      return compareName(a, b)
    case 'name-desc':
      return compareName(b, a)
    case 'projects-desc':
      return (Number(b?.project_count) || 0) - (Number(a?.project_count) || 0) || compareOrder(a, b)
    case 'available-first':
      return Number(Boolean(b?.available)) - Number(Boolean(a?.available)) || compareOrder(a, b)
    case 'order':
    default:
      return compareOrder(a, b)
  }
}

function upsertMember(list, item) {
  if (!item) return list
  const index = list.findIndex((m) => sameMember(m, item))
  if (index === -1) return [...list, item]
  const next = [...list]
  next[index] = { ...next[index], ...item }
  return next
}

function createListStore() {
  const api = useApi()
  const items = shallowRef([])
  watch(
    api.data,
    (payload) => {
      items.value = Array.isArray(payload?.data) ? payload.data : []
    },
    { flush: 'sync' },
  )
  return { api, items, pending: null, pendingKey: null }
}

function loadList(store, path, filters) {
  const key = JSON.stringify(filters)
  if (store.pending && store.pendingKey === key) return store.pending

  const result = store.api.get(path, filters).then(remember).finally(() => {
    if (store.pending === result) {
      store.pending = null
      store.pendingKey = null
    }
  })
  store.pendingKey = key
  store.pending = result
  return result
}

// Satu pasang daftar per aplikasi Vue; komponen di aplikasi lain (termasuk test)
// tidak saling berbagi data. Respons admin tidak pernah masuk ke daftar publik.
const appStores = new WeakMap()

function listStoresForCurrentApp() {
  const app = getCurrentInstance()?.appContext.app
  if (!app) return { publicList: createListStore(), adminList: createListStore() }

  let stores = appStores.get(app)
  if (!stores) {
    const detached = effectScope(true)
    stores = detached.run(() => {
      const publicList = createListStore()
      const adminList = createListStore()
      watch(
        authToken,
        () => {
          adminList.api.abort()
          adminList.api.data.value = null
          adminList.items.value = []
        },
        { flush: 'sync' },
      )
      return { publicList, adminList }
    })
    app.onUnmount?.(() => detached.stop())
    appStores.set(app, stores)
  }
  return stores
}

/**
 * State anggota tim, computed tersedia/terurut/terfilter, pengambilan data publik & admin,
 * serta operasi CRUD anggota lewat useApi().
 */
export function useMembers(personal = false) {
  const { publicList, adminList } = listStoresForCurrentApp()
  const detailApi = useApi()
  const mutationApi = useApi()
  const scope = ref('public')
  const listStore = computed(() => (scope.value === 'admin' ? adminList : publicList))
  const items = computed({
    get: () => listStore.value.items.value,
    set: (value) => { listStore.value.items.value = value },
  })

  const members = computed(() => items.value)
  const meta = computed(() => listStore.value.api.data.value?.meta ?? null)
  const loaded = computed(() => listStore.value.api.data.value !== null)
  const currentMember = computed(() => detailApi.data.value?.data ?? null)
  const loadedDetail = computed(() => detailApi.data.value !== null)

  // State filter & urutan reaktif untuk halaman Tim publik maupun CMS admin.
  const search = ref('')
  const roleKey = ref('all')
  const availableOnly = ref(false)
  const availability = ref('all')
  const sortBy = ref('order')

  const availableMembers = computed(() =>
    items.value.filter((member) => Boolean(member?.available)),
  )
  const availableCount = computed(() => availableMembers.value.length)

  const roles = computed(() => {
    const counts = new Map()
    for (const member of items.value) {
      const key = member?.role_key
      if (!key) continue
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }

    const result = MEMBER_ROLES.filter((role) => counts.has(role.value)).map((role) => ({
      key: role.value,
      label: role.label,
      count: counts.get(role.value),
    }))

    for (const [key, count] of counts.entries()) {
      if (!MEMBER_ROLES.some((role) => role.value === key)) {
        result.push({ key, label: key, count })
      }
    }

    return result
  })

  const filteredMembers = computed(() =>
    items.value.filter(
      (member) =>
        matchesSearch(member, search.value) &&
        matchesRole(member, roleKey.value) &&
        matchesAvailability(member, availableOnly.value, availability.value),
    ),
  )

  const sortedMembers = computed(() =>
    [...filteredMembers.value].sort((a, b) => compareMembers(a, b, sortBy.value)),
  )

  function resetFilters() {
    search.value = ''
    roleKey.value = 'all'
    availableOnly.value = false
    availability.value = 'all'
    sortBy.value = 'order'
  }

  // ---------- Pengambilan data ----------

  function fetchMembers(filters = {}) {
    scope.value = 'public'
    return loadList(publicList, '/members', filters)
  }

  function fetchAdminMembers(filters = {}) {
    scope.value = 'admin'
    return loadList(adminList, '/admin/members', filters)
  }

  function fetchAdminMember(id) {
    scope.value = 'admin'
    if (personal) return detailApi.get('/member/profile')
    return detailApi.get(`/admin/members/${encodeURIComponent(id)}`).then(remember)
  }

  function fetchMember(slug) {
    return detailApi.get(`/members/${encodeURIComponent(slug)}`).then(remember)
  }

  // ---------- Operasi CRUD admin (E5-03 / E5-06 / E5-08) ----------

  async function createMember(payload) {
    scope.value = 'admin'
    const result = await mutationApi.post('/admin/members', payload)
    if (!result?.data) return null
    items.value = upsertMember(items.value, result.data)
    remember(result)
    return result.data
  }

  async function updateMember(id, payload) {
    scope.value = 'admin'
    const result = await mutationApi.put(`/admin/members/${encodeURIComponent(id)}`, payload)
    if (!result?.data) return null
    items.value = upsertMember(items.value, result.data)
    remember(result)
    return result.data
  }

  async function patchMember(id, payload) {
    scope.value = 'admin'
    const result = await mutationApi.patch(`/admin/members/${encodeURIComponent(id)}`, payload)
    if (!result?.data) return null
    items.value = upsertMember(items.value, result.data)
    remember(result)
    return result.data
  }

  function toggleAvailability(id, nextAvailable) {
    const current = adminList.items.value.find((member) => member.id === id)
    const value = nextAvailable ?? !current?.available
    return patchMember(id, { is_available: Boolean(value) })
  }

  async function deleteMember(id) {
    scope.value = 'admin'
    await mutationApi.del(`/admin/members/${encodeURIComponent(id)}`)
    if (mutationApi.error.value) return false
    items.value = items.value.filter((member) => member.id !== id)
    return true
  }

  function removeLocalMember(id) {
    scope.value = 'admin'
    const index = items.value.findIndex((member) => member.id === id)
    if (index === -1) return null
    const removed = items.value[index]
    items.value = items.value.filter((member) => member.id !== id)
    return { member: removed, index }
  }

  function restoreLocalMember(member, index = 0) {
    scope.value = 'admin'
    if (!member || items.value.some((item) => sameMember(item, member))) return
    const next = [...items.value]
    const safeIndex = Math.max(0, Math.min(index, next.length))
    next.splice(safeIndex, 0, member)
    items.value = next
  }

  function setLocalOrder(orderedMembers) {
    scope.value = 'admin'
    items.value = orderedMembers.map((member, index) => ({
      ...member,
      sort_order: index,
    }))
  }

  async function reorderMembers(orderedIds) {
    scope.value = 'admin'
    const result = await mutationApi.patch('/admin/members/reorder', { ids: orderedIds })
    if (!result?.data) return null
    items.value = result.data
    remember(result)
    return result.data
  }

  return {
    // State data & metadata
    members,
    meta,
    currentMember,

    // State loading & error
    loading: computed(() => listStore.value.api.loading.value),
    /** false sampai respons pertama berhasil diterima */
    loaded,
    error: computed(() => listStore.value.api.error.value),
    loadingDetail: detailApi.loading,
    loadedDetail,
    detailError: detailApi.error,
    saving: mutationApi.loading,
    saveError: mutationApi.error,
    fieldErrors: mutationApi.fieldErrors,

    // State filter & computed turunan
    search,
    roleKey,
    availableOnly,
    availability,
    sortBy,
    availableMembers,
    availableCount,
    roles,
    filteredMembers,
    sortedMembers,
    resetFilters,

    // Pengambilan data
    fetchMembers,
    fetchAdminMembers,
    fetchAdminMember,
    fetchMember,

    // CRUD admin
    createMember,
    updateMember,
    patchMember,
    toggleAvailability,
    deleteMember,
    removeLocalMember,
    restoreLocalMember,
    setLocalOrder,
    reorderMembers,
  }
}

export function useMember() {
  const store = useMembers()
  return {
    member: store.currentMember,
    loading: store.loadingDetail,
    loaded: store.loadedDetail,
    error: store.detailError,
    fetchMember: store.fetchMember,
  }
}

// Catat nama & warna pita untuk tirai perpindahan halaman.
function remember(payload) {
  rememberMembers(payload?.data)
  return payload
}
