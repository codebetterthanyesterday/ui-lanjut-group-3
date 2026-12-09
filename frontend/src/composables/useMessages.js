import { computed, ref, shallowRef, watch } from 'vue'
import { ApiError, apiFetch, authToken, useApi } from './useApi'

export const MESSAGES_STORAGE_KEY = 'portofolio.messages'

export const CONTACT_NEEDS = ['Website', 'Aplikasi mobile', 'UI/UX', 'API / backend', 'Lainnya']

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE_RE = /^(\+62|62|0)8\d{7,11}$/

/**
 * Validasi client-side form kontak berbentuk kalimat (sama dengan aturan backend & prototype).
 */
export function validateContactForm(form) {
  const errors = {}
  const name = String(form?.name ?? '').trim()
  const email = String(form?.email ?? '').trim()
  const phone = String(form?.phone ?? '').replace(/[\s-]/g, '')
  const need = String(form?.need ?? '').trim()
  const body = String(form?.body ?? '').trim()

  if (!name) errors.name = 'Nama wajib diisi'
  else if (name.length < 3) errors.name = 'Minimal 3 huruf'

  if (!email) errors.email = 'Email wajib diisi'
  else if (!EMAIL_RE.test(email)) errors.email = 'Contoh: nama@domain.com'

  if (!phone) errors.phone = 'Nomor HP wajib diisi'
  else if (!PHONE_RE.test(phone)) errors.phone = 'Format 08xx atau +628xx'

  if (!need) errors.need = 'Pilih salah satu'

  if (!body) errors.body = 'Ceritakan sedikit kebutuhanmu'
  else if (body.length < 20) errors.body = `Minimal 20 karakter (kurang ${20 - body.length} lagi)`
  else if (body.length > 500) errors.body = 'Maksimal 500 karakter'

  return errors
}

function readStoredRefs() {
  try {
    const raw = localStorage.getItem(MESSAGES_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return [
      ...new Set(
        parsed
          .map((item) => (typeof item === 'string' ? item : item?.reference))
          .filter((refValue) => typeof refValue === 'string' && refValue.trim() !== '')
          .map((refValue) => refValue.trim().toUpperCase()),
      ),
    ]
  } catch {
    return []
  }
}

function writeStoredRefs(refs) {
  try {
    localStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify(refs))
  } catch {
    // Abaikan bila localStorage diblokir (mode privat).
  }
}

// State singleton yang dibagi ke AdminLayout (badge rail & dock), SiteHeader, SiteDock, dan halaman pesan.
const unreadCount = ref(0)
const myRefs = ref(readStoredRefs())
const myMessages = shallowRef([])
const lastSentMessage = shallowRef(null)
let unreadRequest = null

export function setUnreadCount(value) {
  const num = Number(value)
  unreadCount.value = Number.isFinite(num) && num >= 0 ? num : 0
}

function rememberReference(reference) {
  const normalized = String(reference ?? '')
    .trim()
    .toUpperCase()
  if (!normalized) return
  const next = [normalized, ...myRefs.value.filter((item) => item !== normalized)]
  myRefs.value = next
  writeStoredRefs(next)
}

function forgetReference(reference) {
  const normalized = String(reference ?? '')
    .trim()
    .toUpperCase()
  const next = myRefs.value.filter((item) => item !== normalized)
  myRefs.value = next
  writeStoredRefs(next)
}

function upsertMessage(list, item) {
  if (!item) return list
  const index = list.findIndex((m) => m.id === item.id || m.reference === item.reference)
  if (index === -1) return [item, ...list]
  const next = [...list]
  next[index] = { ...next[index], ...item }
  return next
}

function normalizeText(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
}

function matchesSearch(message, query) {
  const needle = normalizeText(query)
  if (!needle) return true
  const haystack = [
    message?.reference,
    message?.name,
    message?.email,
    message?.phone,
    message?.need,
    message?.body,
    message?.to_member?.name,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  return haystack.includes(needle)
}

function computeCountsFromList(list) {
  const counts = { all: list.length, sent: 0, read: 0, replied: 0 }
  for (const item of list) {
    if (item?.status && Object.hasOwn(counts, item.status)) {
      counts[item.status] += 1
    }
  }
  return counts
}

/**
 * Composable pesan kontak (publik & admin).
 * Menyediakan pengiriman form kontak, pelacakan tiket pengunjung, kotak pesan admin,
 * serta hitungan belum dibaca singleton untuk badge navigasi.
 */
export function useMessages() {
  const listApi = useApi()
  const detailApi = useApi()
  const mutationApi = useApi()
  const sendApi = useApi()
  const ticketApi = useApi()

  const items = shallowRef([])
  const serverCounts = ref(null)

  watch(
    listApi.data,
    (payload) => {
      const next = Array.isArray(payload?.data) ? payload.data : []
      items.value = next
      if (payload?.counts) {
        serverCounts.value = payload.counts
        setUnreadCount(payload.counts.sent ?? 0)
      } else if (payload) {
        const derived = computeCountsFromList(next)
        serverCounts.value = derived
        setUnreadCount(derived.sent)
      }
    },
    { flush: 'sync' },
  )

  const messages = computed(() => items.value)
  const meta = computed(() => listApi.data.value?.meta ?? null)
  const loaded = computed(() => listApi.data.value !== null)
  const currentMessage = computed(() => detailApi.data.value?.data ?? null)
  const ticket = computed(() => ticketApi.data.value?.data ?? lastSentMessage.value)

  const search = ref('')
  const statusFilter = ref('all')
  const toFilter = ref('all')

  const statusCounts = computed(() => {
    if (serverCounts.value) return serverCounts.value
    return computeCountsFromList(items.value)
  })

  const filteredMessages = computed(() =>
    items.value.filter((msg) => {
      if (statusFilter.value !== 'all' && msg.status !== statusFilter.value) return false
      if (toFilter.value === 'tim' && msg.to_member_id !== null) return false
      if (
        toFilter.value !== 'all' &&
        toFilter.value !== 'tim' &&
        String(msg.to_member_id) !== String(toFilter.value)
      ) {
        return false
      }
      return matchesSearch(msg, search.value)
    }),
  )

  function resetFilters() {
    search.value = ''
    statusFilter.value = 'all'
    toFilter.value = 'all'
  }

  function adjustCountsOnStatusChange(prevStatus, nextStatus) {
    if (prevStatus === nextStatus) return
    if (serverCounts.value) {
      const next = { ...serverCounts.value }
      if (prevStatus && Object.hasOwn(next, prevStatus)) next[prevStatus] = Math.max(0, next[prevStatus] - 1)
      if (nextStatus && Object.hasOwn(next, nextStatus)) next[nextStatus] += 1
      serverCounts.value = next
      setUnreadCount(next.sent)
    } else {
      setUnreadCount(items.value.filter((m) => m.status === 'sent').length)
    }
  }

  // ---------- Publik ----------

  const myMessageCount = computed(() => myRefs.value.length)
  const repliedCount = computed(
    () => myMessages.value.filter((m) => m.status === 'replied').length,
  )

  const loadingMine = ref(false)
  const mineLoaded = ref(false)
  const mineError = ref(null)

  async function sendMessage(payload) {
    const result = await sendApi.post('/messages', payload)
    if (!result?.data) return null
    lastSentMessage.value = result.data
    rememberReference(result.data.reference)
    myMessages.value = upsertMessage(myMessages.value, result.data)
    return result.data
  }

  async function fetchTicket(reference) {
    const normalized = String(reference ?? '')
      .trim()
      .toUpperCase()
    if (!normalized) return null
    const result = await ticketApi.get(`/messages/${encodeURIComponent(normalized)}`)
    if (!result?.data) return null
    lastSentMessage.value = result.data
    return result.data
  }

  async function fetchMyMessages() {
    const refs = [...myRefs.value]
    if (!refs.length) {
      myMessages.value = []
      mineLoaded.value = true
      mineError.value = null
      return []
    }

    loadingMine.value = true
    mineError.value = null

    try {
      const results = await Promise.allSettled(
        refs.map((refCode) => apiFetch(`/messages/${encodeURIComponent(refCode)}`)),
      )

      const loadedList = []
      let firstNetworkError = null

      results.forEach((outcome, index) => {
        if (outcome.status === 'fulfilled' && outcome.value?.data) {
          loadedList.push(outcome.value.data)
        } else if (outcome.status === 'rejected') {
          const err = outcome.reason
          if (err instanceof ApiError && err.status === 404) {
            forgetReference(refs[index])
          } else if (!firstNetworkError) {
            firstNetworkError = err instanceof Error ? err : new ApiError(-1, 'Gagal memuat pesan.')
          }
        }
      })

      if (loadedList.length === 0 && firstNetworkError) {
        mineError.value = firstNetworkError
        return []
      }

      loadedList.sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')))
      myMessages.value = loadedList
      mineLoaded.value = true
      return loadedList
    } finally {
      loadingMine.value = false
    }
  }

  async function lookupAndRemember(reference) {
    const normalized = String(reference ?? '')
      .trim()
      .toUpperCase()
    if (!normalized) return null
    const result = await ticketApi.get(`/messages/${encodeURIComponent(normalized)}`)
    if (!result?.data) return null
    rememberReference(result.data.reference)
    myMessages.value = upsertMessage(myMessages.value, result.data)
    mineLoaded.value = true
    return result.data
  }

  // ---------- Admin ----------

  function fetchAdminMessages(params = {}) {
    return listApi.get('/admin/messages', params)
  }

  function loadUnreadCount() {
    if (!authToken.value) return Promise.resolve(null)
    unreadRequest ??= apiFetch('/admin/messages', { query: { per_page: 1 } })
      .then((payload) => {
        if (payload?.counts) {
          setUnreadCount(payload.counts.sent ?? 0)
        } else if (Array.isArray(payload?.data)) {
          setUnreadCount(payload.data.filter((m) => m.status === 'sent').length)
        }
        return unreadCount.value
      })
      .catch(() => null)
      .finally(() => {
        unreadRequest = null
      })
    return unreadRequest
  }

  function fetchAdminMessage(id) {
    return detailApi.get(`/admin/messages/${encodeURIComponent(id)}`)
  }

  async function updateMessageStatus(id, nextStatus) {
    const existing = items.value.find((m) => m.id === id)
    const prevStatus = existing?.status
    const result = await mutationApi.patch(`/admin/messages/${encodeURIComponent(id)}/status`, {
      status: nextStatus,
    })
    if (!result?.data) return null
    items.value = upsertMessage(items.value, result.data)
    adjustCountsOnStatusChange(prevStatus, result.data.status)
    return result.data
  }

  function markAsRead(id) {
    const existing = items.value.find((m) => m.id === id)
    if (existing && existing.status !== 'sent') return Promise.resolve(existing)
    return updateMessageStatus(id, 'read')
  }

  async function replyMessage(id, replyText) {
    const existing = items.value.find((m) => m.id === id)
    const prevStatus = existing?.status
    const result = await mutationApi.post(`/admin/messages/${encodeURIComponent(id)}/reply`, {
      reply: replyText,
    })
    if (!result?.data) return null
    items.value = upsertMessage(items.value, result.data)
    adjustCountsOnStatusChange(prevStatus, result.data.status)
    return result.data
  }

  async function deleteMessage(id) {
    const existing = items.value.find((m) => m.id === id)
    await mutationApi.del(`/admin/messages/${encodeURIComponent(id)}`)
    if (mutationApi.error.value) return false
    items.value = items.value.filter((m) => m.id !== id)
    if (serverCounts.value) {
      const next = { ...serverCounts.value, all: Math.max(0, serverCounts.value.all - 1) }
      if (existing?.status && Object.hasOwn(next, existing.status)) {
        next[existing.status] = Math.max(0, next[existing.status] - 1)
      }
      serverCounts.value = next
      setUnreadCount(next.sent)
    } else {
      setUnreadCount(items.value.filter((m) => m.status === 'sent').length)
    }
    return true
  }

  return {
    // Publik
    myRefs,
    myMessages,
    myMessageCount,
    repliedCount,
    lastSentMessage,
    ticket,
    loadingTicket: ticketApi.loading,
    ticketError: ticketApi.error,
    sending: sendApi.loading,
    sendError: sendApi.error,
    sendFieldErrors: sendApi.fieldErrors,
    loadingMine,
    mineLoaded,
    mineError,
    sendMessage,
    fetchTicket,
    fetchMyMessages,
    lookupAndRemember,
    forgetReference,

    // Admin
    messages,
    meta,
    currentMessage,
    unreadCount,
    statusCounts,
    loading: listApi.loading,
    loaded,
    error: listApi.error,
    loadingDetail: detailApi.loading,
    detailError: detailApi.error,
    saving: mutationApi.loading,
    saveError: mutationApi.error,
    fieldErrors: mutationApi.fieldErrors,
    search,
    statusFilter,
    toFilter,
    filteredMessages,
    resetFilters,
    fetchAdminMessages,
    loadUnreadCount,
    fetchAdminMessage,
    updateMessageStatus,
    markAsRead,
    replyMessage,
    deleteMessage,
  }
}

/** Khusus unit test: reset semua state singleton pesan dan localStorage. */
export function resetMessagesState() {
  unreadCount.value = 0
  unreadRequest = null
  myRefs.value = []
  myMessages.value = []
  lastSentMessage.value = null
  writeStoredRefs([])
}
