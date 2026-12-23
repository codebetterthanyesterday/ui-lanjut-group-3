const BROWSERS = [
  [/Edg\//, 'Edge'],
  [/OPR\//, 'Opera'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\//, 'Chrome'],
  [/Safari\//, 'Safari'],
]
const SYSTEMS = [
  [/iPhone/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Android/, 'Android'],
  [/Windows/, 'Windows'],
  [/Mac OS X|Macintosh/, 'macOS'],
  [/Linux/, 'Linux'],
]

const match = (list, text) => list.find(([pattern]) => pattern.test(text))?.[1]

/** User-agent mentah -> "Chrome di macOS". Nama yang tidak dikenali tampil apa adanya. */
export function deviceName(userAgent) {
  const text = String(userAgent ?? '')
  const parts = [match(BROWSERS, text), match(SYSTEMS, text)].filter(Boolean)
  if (parts.length) return parts.join(' di ')
  return text && text.length <= 40 ? text : 'Perangkat lain'
}
