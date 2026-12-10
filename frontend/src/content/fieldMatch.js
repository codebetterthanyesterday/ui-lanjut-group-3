// Klik-untuk-ubah (E9-19): mencocokkan teks yang tampil di halaman dengan isian CMS-nya.
// Teks di halaman tidak perlu ditandai satu per satu: setiap teks dari CMS dicari
// jalurnya ("hero.lede", "flow.items.0.title") berdasarkan isinya.

/** Samakan teks untuk dibandingkan: buang penanda _tipis_ dan semua spasi. */
export function normalizeText(text) {
  return String(text ?? '')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/\s+/g, '')
}

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function pattern(text) {
  const value = normalizeText(text)
  if (!/\{\w+\}/.test(value)) return { value }
  // Penanda {nama} diisi saat tampil, jadi cocokkan dengan teks apa pun di posisinya.
  const source = value
    .split(/\{\w+\}/)
    .map(escape)
    .join('.+?')
  return { value, regex: new RegExp(`^${source}$`) }
}

/**
 * Daftar semua teks isian dalam konten satu halaman.
 * Judul dua bagian (title + title_thin) juga didaftarkan gabungannya, menunjuk ke title.
 * @returns {{ key: string, path: string, value: string, regex?: RegExp }[]}
 */
export function collectTexts(key, content, prefix = '') {
  const out = []
  if (Array.isArray(content)) {
    content.forEach((item, i) => out.push(...collectTexts(key, item, `${prefix}${i}.`)))
    return out
  }
  if (content && typeof content === 'object') {
    if (typeof content.title === 'string' && typeof content.title_thin === 'string') {
      const joined = pattern(`${content.title}${content.title_thin}`)
      if (joined.value) out.push({ key, path: `${prefix}title`, ...joined })
    }
    for (const [name, value] of Object.entries(content)) {
      out.push(...collectTexts(key, value, `${prefix}${name}.`))
    }
    return out
  }
  if (typeof content === 'string' && content.trim()) {
    out.push({ key, path: prefix.slice(0, -1), ...pattern(content) })
  }
  return out
}

/** Isian yang teksnya sama persis dengan `text` (penanda {nama} boleh berisi apa saja). */
export function findField(text, entries) {
  const value = normalizeText(text)
  if (!value) return null
  return (
    entries.find((entry) => entry.value === value) ??
    entries.find((entry) => entry.regex?.test(value)) ??
    null
  )
}

/** Cadangan untuk potongan teks (mis. sebagian paragraf bertanda _tipis_): cari isian yang memuatnya. */
export function findFieldContaining(text, entries) {
  const value = normalizeText(text)
  if (value.length < 6) return null
  return entries.find((entry) => entry.value.includes(value)) ?? null
}
