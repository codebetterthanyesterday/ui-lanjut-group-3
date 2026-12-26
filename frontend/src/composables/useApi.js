import { ref, shallowRef } from 'vue'

// Satu pintu untuk semua panggilan API ke backend Laravel.

const BASE_URL = (import.meta.env.VITE_API_URL ?? '/api').replace(/\/+$/, '')
const TOKEN_KEY = 'portofolio.token'

const STATUS_MESSAGES = {
  0: 'Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.',
  401: 'Sesi berakhir. Silakan masuk kembali.',
  403: 'Anda tidak punya akses ke data ini.',
  404: 'Data tidak ditemukan.',
  409: 'Data sudah berubah. Muat ulang dan periksa versi terbaru.',
  413: 'Berkas terlalu besar untuk server.',
  422: 'Periksa kembali isian yang ditandai.',
  429: 'Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.',
  500: 'Terjadi kesalahan pada server. Coba beberapa saat lagi.',
}

function readStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

/** Token Sanctum yang dibagi ke seluruh aplikasi. */
export const authToken = ref(readStoredToken())

export function setAuthToken(token) {
  authToken.value = token || null
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // localStorage bisa diblokir (mode privat); token tetap ada di memori.
  }
}

let unauthorizedHandler = null

/** Daftarkan aksi saat server membalas 401, mis. arahkan ke halaman login. */
export function onUnauthorized(handler) {
  unauthorizedHandler = handler
}

export class ApiError extends Error {
  constructor(status, message, fieldErrors = {}, payload = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
    this.payload = payload
  }
}

/** Ubah format 422 Laravel ({ errors: { kolom: [pesan] } }) menjadi { kolom: pesan }. */
export function toFieldErrors(errors = {}) {
  return Object.fromEntries(
    Object.entries(errors).map(([field, messages]) => [
      field,
      Array.isArray(messages) ? messages[0] : String(messages),
    ]),
  )
}

export function buildUrl(path, query) {
  const url = /^https?:\/\//.test(path) ? path : `${BASE_URL}/${path.replace(/^\/+/, '')}`
  if (!query) return url
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.append(key, value)
  }
  const qs = params.toString()
  return qs ? `${url}?${qs}` : url
}

async function parseBody(response) {
  if (response.status === 204) return null
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

/**
 * Panggilan fetch mentah. Mengembalikan body JSON atau melempar ApiError.
 * Dipakai langsung bila tidak perlu state reaktif. `as: 'blob'` untuk isi berkas.
 */
export async function apiFetch(
  path,
  { method = 'GET', body, query, headers = {}, signal, as = 'json' } = {},
) {
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData
  const finalHeaders = { Accept: 'application/json', ...headers }
  if (body !== undefined && !isFormData) finalHeaders['Content-Type'] = 'application/json'
  if (authToken.value) finalHeaders.Authorization = `Bearer ${authToken.value}`

  let response
  try {
    const init = { method, headers: finalHeaders, signal }
    if (body !== undefined) init.body = isFormData ? body : JSON.stringify(body)
    response = await fetch(buildUrl(path, query), init)
  } catch (err) {
    if (err?.name === 'AbortError') throw err
    throw new ApiError(0, STATUS_MESSAGES[0])
  }

  if (response.ok && as === 'blob') return response.blob()
  const payload = await parseBody(response)
  if (response.ok) return payload
  throw failure(response.status, payload)
}

/** Ubah respons gagal menjadi ApiError; 401 juga mengakhiri sesi. */
function failure(status, payload) {
  if (status === 401) {
    setAuthToken(null)
    unauthorizedHandler?.()
  }
  const fieldErrors = status === 422 ? toFieldErrors(payload?.errors) : {}
  const fallback = STATUS_MESSAGES[status] ?? (status >= 500 ? STATUS_MESSAGES[500] : null)
  const message =
    (status === 422 ? payload?.message : null) || fallback || `Permintaan gagal (${status}).`
  return new ApiError(status, message, fieldErrors, payload)
}

/**
 * Unggah FormData dengan progres asli. Memakai XMLHttpRequest karena fetch tidak
 * melaporkan progres kirim. Galatnya sama dengan apiFetch; batal lewat `signal`.
 *
 * @param {(percent: number) => void} [onProgress] 0-100 dari byte yang sudah terkirim
 */
export function apiUpload(path, body, { onProgress, signal } = {}) {
  return new Promise((resolve, reject) => {
    const aborted = () => reject(new DOMException('Unggahan dibatalkan.', 'AbortError'))
    if (signal?.aborted) return aborted()

    const xhr = new XMLHttpRequest()
    const cancel = () => xhr.abort()
    signal?.addEventListener('abort', cancel, { once: true })
    xhr.open('POST', buildUrl(path))
    xhr.setRequestHeader('Accept', 'application/json')
    if (authToken.value) xhr.setRequestHeader('Authorization', `Bearer ${authToken.value}`)
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100))
    }
    xhr.onabort = aborted
    xhr.onerror = () => reject(new ApiError(0, STATUS_MESSAGES[0]))
    xhr.onload = () => {
      let payload = xhr.responseText || null
      try {
        payload = JSON.parse(payload)
      } catch {
        // Bukan JSON: biarkan teks apa adanya.
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(payload)
      else reject(failure(xhr.status, payload))
    }
    xhr.onloadend = () => signal?.removeEventListener('abort', cancel)
    xhr.send(body)
  })
}

/**
 * Composable dengan state reaktif loading / error / data.
 * Setiap pemanggilan useApi() punya state sendiri.
 */
export function useApi() {
  const data = shallowRef(null)
  const error = ref(null)
  const fieldErrors = ref({})
  const loading = ref(false)
  let controller = null
  let pending = 0

  /**
   * Permintaan baca yang baru menggantikan yang lama. Permintaan tulis tidak pernah saling
   * membatalkan: server mungkin sudah menjalankannya, jadi hasilnya harus tetap ditunggu.
   */
  async function request(path, options = {}) {
    const current = new AbortController()
    if ((options.method ?? 'GET') === 'GET') {
      controller?.abort()
      controller = current
    }

    pending++
    loading.value = true
    error.value = null
    fieldErrors.value = {}
    try {
      const result = await apiFetch(path, { ...options, signal: current.signal })
      data.value = result
      // Permintaan lain yang gagal lebih dulu tidak boleh terbaca sebagai kegagalan yang ini.
      error.value = null
      fieldErrors.value = {}
      return result
    } catch (err) {
      if (err?.name === 'AbortError') return null
      error.value =
        err instanceof ApiError ? err : new ApiError(-1, err?.message ?? 'Kesalahan tak terduga.')
      fieldErrors.value = error.value.fieldErrors ?? {}
      return null
    } finally {
      pending--
      loading.value = pending > 0
      if (controller === current) controller = null
    }
  }

  return {
    data,
    error,
    fieldErrors,
    loading,
    request,
    get: (path, query, options) => request(path, { ...options, query }),
    post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
    put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
    patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
    del: (path, options) => request(path, { ...options, method: 'DELETE' }),
    abort: () => controller?.abort(),
  }
}
