// Utilitas editor CMS: bandingkan isian dengan nilai bawaan.

export const clone = (value) => (value === undefined ? undefined : structuredClone(toRaw(value)))

function toRaw(value) {
  // structuredClone menolak Proxy reaktif Vue; JSON cukup untuk konten (teks, angka, daftar).
  return JSON.parse(JSON.stringify(value))
}

export const isEqual = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

/**
 * Hanya simpan isian yang berbeda dari bawaan. Isian yang sama dengan bawaan tidak dikirim,
 * jadi bila bawaan di kode diperbarui, halaman ikut memakai bawaan yang baru.
 * Mengembalikan undefined bila semuanya sama dengan bawaan.
 */
export function diffContent(defaults, values) {
  if (isObject(defaults) && isObject(values)) {
    const out = {}
    for (const [name, value] of Object.entries(values)) {
      const changed = diffContent(defaults[name], value)
      if (changed !== undefined) out[name] = changed
    }
    return Object.keys(out).length ? out : undefined
  }
  return isEqual(defaults, values) ? undefined : values
}

/** Ambil nilai di jalur bertitik, mis. "services.items.1.title". */
export function getPath(source, path) {
  return path.split('.').reduce((value, key) => value?.[key], source)
}
