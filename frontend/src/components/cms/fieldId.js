/** id elemen isian dari jalur bertitik: "hero.lede" -> "f-hero-lede". */
export function fieldId(path) {
  return `f-${path.replace(/\./g, '-')}`
}
