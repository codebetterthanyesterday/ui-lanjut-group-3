// Penanda huruf tipis di teks CMS: _kata_ (E14-05). Dipakai situs (ThinText) dan isian CMS
// (ThinField), jadi keduanya selalu membaca teks dengan cara yang sama.

// Garis bawah yang memang bagian dari teks ditulis dengan karakter tak terlihat di belakangnya,
// dan hanya bila tanpa itu ia terbaca sebagai penanda.
const GUARD = '\u2060'
const THIN = new RegExp(`_(?!${GUARD})((?:[^_]|_${GUARD})+)_(?!${GUARD})`)

/** Teks tersimpan menjadi potongan `{ value, thin }`. */
export const parseThin = (text) =>
  String(text ?? '')
    .split(THIN)
    .map((value, i) => ({ value: value.replaceAll(`_${GUARD}`, '_'), thin: i % 2 === 1 }))
    .filter((part) => part.value)

/** Potongan yang sama jenisnya disatukan; spasi di tepi huruf tipis dikeluarkan. */
function tidy(parts) {
  const out = []
  const add = (value, thin) => {
    const last = out.at(-1)
    if (!value) return
    if (last?.thin === thin) last.value += value
    else out.push({ value, thin })
  }
  // Digabung dulu, supaya spasi di antara dua potongan tipis tetap ikut tipis.
  for (const { value, thin } of parts) add(value, thin)
  for (const { value, thin } of out.splice(0)) {
    if (!thin) add(value, false)
    else {
      const [, before, word, after] = value.match(/^(\s*)(.*?)(\s*)$/s)
      add(before, false)
      add(word, true)
      add(after, false)
    }
  }
  return out
}

/** Kebalikan parseThin: potongan menjadi teks tersimpan. */
export function writeThin(parts) {
  const clean = tidy(parts)
  const write = (escape) =>
    clean.map(({ value, thin }) => (thin ? `_${escape(value)}_` : escape(value))).join('')
  const plain = write((value) => value)
  const same = JSON.stringify(parseThin(plain)) === JSON.stringify(clean)
  return same ? plain : write((value) => value.replaceAll('_', `_${GUARD}`))
}
