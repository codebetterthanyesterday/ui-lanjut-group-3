/**
 * true di perangkat layar sentuh tanpa mouse (HP, tablet). Dipakai untuk kata petunjuk
 * ("ketuk", bukan "seret") dan pola sentuh; ukuran layar tetap diatur lewat CSS.
 */
export function useTouch() {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(hover: none)').matches)
}
