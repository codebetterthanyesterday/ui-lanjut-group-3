import { computed, ref, shallowRef, watch } from 'vue'
import { apiFetch, authToken, setAuthToken, ApiError } from './useApi'

// State autentikasi dibagi ke seluruh aplikasi (didefinisikan di luar fungsi).
const EXPIRES_KEY = 'portofolio.token_expires_at'

function readExpiry() {
  try {
    return localStorage.getItem(EXPIRES_KEY)
  } catch {
    return null
  }
}

function writeExpiry(value) {
  try {
    if (value) localStorage.setItem(EXPIRES_KEY, value)
    else localStorage.removeItem(EXPIRES_KEY)
  } catch {
    // abaikan: localStorage tidak tersedia
  }
}

const user = shallowRef(null)
const expiresAt = ref(readExpiry())
const loading = ref(false)
const error = ref(null)
const fieldErrors = ref({})

// Token dihapus (logout atau balasan 401 dari useApi): bersihkan juga data admin.
watch(
  authToken,
  (token) => {
    if (!token) {
      user.value = null
      expiresAt.value = null
      writeExpiry(null)
    }
  },
  { flush: 'sync' },
)

function isExpired() {
  return Boolean(expiresAt.value) && Date.parse(expiresAt.value) <= Date.now()
}

const isAuthenticated = computed(() => Boolean(authToken.value) && !isExpired())

function clearSession() {
  setAuthToken(null)
  user.value = null
  expiresAt.value = null
  writeExpiry(null)
}

async function login(credentials, shared = false) {
  loading.value = true
  error.value = null
  fieldErrors.value = {}
  try {
    const result = await apiFetch(shared ? '/auth/login' : '/admin/login', {
      method: 'POST',
      body: credentials,
    })
    setAuthToken(result.token)
    expiresAt.value = result.expires_at ?? null
    writeExpiry(expiresAt.value)
    user.value = result.user
    return true
  } catch (err) {
    error.value = err instanceof ApiError ? err : new ApiError(-1, 'Kesalahan tak terduga.')
    fieldErrors.value = error.value.fieldErrors ?? {}
    // 401 di halaman login berarti kredensial salah, bukan sesi habis.
    if (error.value.status === 401) error.value.message = 'Email atau kata sandi salah.'
    return false
  } finally {
    loading.value = false
  }
}

/** Ambil data admin dari token yang tersimpan. Mengembalikan false bila token tidak berlaku. */
async function fetchMe() {
  if (!isAuthenticated.value) {
    clearSession()
    return false
  }
  try {
    const result = await (location.pathname.startsWith('/admin')
      ? apiFetch('/admin/me').catch((err) => {
          if (err.status === 403) return apiFetch('/auth/me')
          throw err
        })
      : apiFetch('/auth/me'))
    user.value = result.data
    return true
  } catch {
    clearSession()
    return false
  }
}

async function logout() {
  try {
    if (authToken.value)
      await apiFetch(user.value?.role === 'member' ? '/auth/logout' : '/admin/logout', {
        method: 'POST',
      })
  } catch {
    // Token mungkin sudah tidak berlaku; sesi lokal tetap dibersihkan.
  } finally {
    clearSession()
  }
}

/** Perbarui data admin setelah profil/avatar disimpan (E10-08). */
function setUser(next) {
  user.value = next
}

export function useAuth() {
  return {
    user,
    setUser,
    isAuthenticated,
    loading,
    error,
    fieldErrors,
    login,
    logout,
    fetchMe,
    clearSession,
  }
}
