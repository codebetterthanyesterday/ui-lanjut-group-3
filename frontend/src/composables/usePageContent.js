import { computed, reactive } from 'vue'
import { apiFetch } from '@/composables/useApi'
import { getDefaults, getPage } from '@/content'
import { startClickToEdit } from '@/composables/clickToEdit'

// Konten halaman pengunjung dari CMS (E9).
//
// - Cache di tingkat modul: setiap halaman diminta sekali per sesi, berapa pun
//   komponen yang memakainya (header, footer, dan halaman berbagi "global").
// - Hasilnya selalu konten terbit yang digabung dengan nilai bawaan skema, jadi
//   situs tetap utuh walau API galat, kosong, atau baru menyimpan sebagian isian.
// - Mode pratinjau: di dalam iframe editor, draf dikirim lewat postMessage dan
//   langsung tampil tanpa disimpan. Hanya pesan dari origin yang sama yang diterima.

export const PREVIEW_MESSAGE = 'cms:preview'
export const PREVIEW_READY = 'cms:preview-ready'
export const PREVIEW_THEME = 'cms:preview-theme'
export const PREVIEW_ESCAPE = 'cms:preview-escape'
export { PREVIEW_FOCUS } from '@/composables/clickToEdit'
const PREVIEW_THEMES = ['light', 'dark']

/** @type {Record<string, { content: object|null, loading: boolean, loaded: boolean, error: Error|null }>} */
const pages = reactive({})
const requests = new Map()
const drafts = reactive({})

function stateOf(key) {
  pages[key] ??= { content: null, loading: false, loaded: false, error: null }
  return pages[key]
}

function load(key, { force = false } = {}) {
  if (!force && requests.has(key)) return requests.get(key)

  const state = stateOf(key)
  state.loading = true
  state.error = null

  const request = apiFetch(`/pages/${key}`)
    .then((payload) => {
      state.content = payload?.data?.content ?? null
      state.loaded = true
    })
    .catch((err) => {
      // Gagal bukan akhir dunia: nilai bawaan tetap tampil. Coba lagi di kunjungan berikutnya.
      state.error = err
      requests.delete(key)
    })
    .finally(() => {
      state.loading = false
    })

  requests.set(key, request)
  return request
}

/**
 * Gabungkan konten tersimpan ke atas nilai bawaan.
 * - Objek digabung per isian, jadi isian yang belum pernah disimpan memakai bawaan.
 * - null / undefined berarti "pakai bawaan" (tombol Kembalikan ke bawaan di editor).
 * - Daftar (array) diganti utuh: urutan dan jumlah item milik pengelola konten.
 * - Isian yang tidak dikenal skema diabaikan.
 */
export function mergeContent(defaults, saved) {
  if (saved === null || saved === undefined) return defaults
  if (Array.isArray(defaults)) return Array.isArray(saved) ? saved : defaults
  if (isObject(defaults)) {
    if (!isObject(saved)) return defaults
    return Object.fromEntries(
      Object.entries(defaults).map(([name, value]) => [name, mergeContent(value, saved[name])]),
    )
  }
  if (defaults !== null && defaults !== undefined && typeof saved !== typeof defaults)
    return defaults
  return saved
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/**
 * Konten satu halaman pengunjung.
 * @param {string} key salah satu PAGE_KEYS, mis. 'home' atau 'global'
 */
export function usePageContent(key) {
  getPage(key) // galat jelas bila kuncinya salah ketik
  const state = stateOf(key)

  if (typeof window !== 'undefined') load(key)

  const content = computed(() =>
    mergeContent(getDefaults(key), key in drafts ? drafts[key] : state.content),
  )

  return {
    content,
    loading: computed(() => state.loading),
    loaded: computed(() => state.loaded),
    error: computed(() => state.error),
    refresh: () => load(key, { force: true }),
  }
}

// ---- Mode pratinjau -------------------------------------------------------

/**
 * Aktif hanya bila halaman dibuka di dalam iframe dengan ?preview, dan induknya adalah
 * halaman admin di origin yang sama. Pengunjung biasa (atau situs lain yang membingkai
 * halaman ini) tidak bisa menyalakan mode pratinjau.
 */
export function detectPreviewMode(win = typeof window === 'undefined' ? null : window) {
  if (!win) return false
  let framed
  try {
    framed = win.self !== win.top
  } catch {
    framed = true
  }
  if (!framed || !new URLSearchParams(win.location.search).has('preview')) return false
  try {
    return win.parent.location.pathname.startsWith('/admin')
  } catch {
    return false // induk lintas origin: lokasinya tidak bisa dibaca
  }
}

export const isPreview = detectPreviewMode()

/**
 * Terapkan pesan pratinjau. Mengembalikan true bila pesan diterima.
 * Dipisah dari listener agar mudah diuji.
 */
export function receivePreviewMessage(event, win = window) {
  if (event.origin !== win.location.origin) return false
  if (event.source !== win.parent) return false

  const { type, key, content, theme } = event.data ?? {}
  if (type === PREVIEW_THEME) {
    // Tema pratinjau hanya untuk iframe ini; pilihan tema pengunjung di localStorage tidak berubah.
    if (!PREVIEW_THEMES.includes(theme)) return false
    win.document.documentElement.setAttribute('data-theme', theme)
    return true
  }
  if (type !== PREVIEW_MESSAGE) return false
  try {
    getPage(key)
  } catch {
    return false
  }
  if (content !== null && !isObject(content)) return false

  // null: editor menutup pratinjau draf, kembali ke konten terbit.
  if (content === null) delete drafts[key]
  else drafts[key] = content
  return true
}

/**
 * Konten yang sedang tampil di pratinjau, per halaman: draf dari editor dulu,
 * lalu halaman lain yang sudah dimuat, dan Global paling akhir (header/footer).
 * @returns {[string, object][]}
 */
export function previewContents() {
  const keys = [...new Set([...Object.keys(drafts), ...Object.keys(pages)])]
  keys.sort((a, b) => (a === 'global') - (b === 'global'))
  return keys.map((key) => [
    key,
    mergeContent(getDefaults(key), key in drafts ? drafts[key] : pages[key]?.content),
  ])
}

/** Dipanggil sekali dari main.js. Di luar mode pratinjau tidak melakukan apa-apa. */
export function startPreviewListener(win = window) {
  if (!detectPreviewMode(win)) return () => {}

  const onMessage = (event) => receivePreviewMessage(event, win)
  // Esc di dalam iframe diteruskan ke editor (keluar dari layar penuh), kecuali sedang
  // dipakai menutup dialog milik halaman itu sendiri.
  const onKeydown = (event) => {
    if (event.key !== 'Escape' || win.document.querySelector('[aria-modal="true"]')) return
    win.parent.postMessage({ type: PREVIEW_ESCAPE }, win.location.origin)
  }
  win.addEventListener('message', onMessage)
  win.addEventListener('keydown', onKeydown, true)
  const stopFocus = startClickToEdit(win, previewContents)
  win.parent.postMessage({ type: PREVIEW_READY }, win.location.origin)
  return () => {
    win.removeEventListener('message', onMessage)
    win.removeEventListener('keydown', onKeydown, true)
    stopFocus()
  }
}

/**
 * Setelah admin menerbitkan (E9-12), cache diisi versi terbit yang baru supaya
 * halaman publik di tab yang sama langsung berubah tanpa memuat ulang.
 */
export function setPublishedContent(key, content) {
  const state = stateOf(key)
  state.content = content ?? null
  state.loaded = true
  state.error = null
  requests.set(key, Promise.resolve())
}

/** Hanya untuk test: kosongkan cache dan draf pratinjau. */
export function resetPageContent() {
  for (const key of Object.keys(pages)) delete pages[key]
  for (const key of Object.keys(drafts)) delete drafts[key]
  requests.clear()
}
