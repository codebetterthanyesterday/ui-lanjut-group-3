// Penanda di teks CMS, mis. "Hubungi {nama}" atau "Profil “{slug}” tidak ada".

/** Ganti {kunci} dengan nilainya. Penanda yang tidak dikenal dibiarkan apa adanya. */
export function fillText(text, values = {}) {
  return String(text ?? '').replace(/\{(\w+)\}/g, (match, key) =>
    key in values ? String(values[key]) : match,
  )
}

/**
 * Pecah teks di sekitar satu penanda, untuk menyisipkan elemen (mis. <code>) di tengahnya.
 * Mengembalikan { before, after, found }.
 */
export function splitText(text, token) {
  const value = String(text ?? '')
  const mark = `{${token}}`
  const at = value.indexOf(mark)
  if (at < 0) return { before: value, after: '', found: false }
  return { before: value.slice(0, at), after: value.slice(at + mark.length), found: true }
}
