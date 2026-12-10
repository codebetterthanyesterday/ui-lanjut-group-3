// Bandingkan revisi dengan draf sekarang (E9-20). Modul murni: tidak memanggil API,
// jadi dipakai RevisionPanel lewat `computed` dan mudah diuji.
import { mergeContent } from '@/composables/usePageContent'
import { getDefaults, getPage } from '@/content'
import { isEqual } from '@/content/diff'
import { normalizeLayout } from '@/content/layout'

export const LAYOUT_LABEL = 'Susunan seksi'
export const EMPTY = '(kosong)'

/**
 * Isian yang berbeda antara revisi dan draf sekarang, urut seperti di editor.
 * `before` = revisi digabung dengan bawaan (sama seperti saat revisi itu terbit),
 * `after`  = nilai di form editor sekarang.
 * @returns {{ path: string, sectionLabel: string, label: string, before: any, after: any }[]}
 */
export function compareContent(pageKey, revisionContent, current) {
  const page = getPage(pageKey)
  const before = mergeContent(getDefaults(pageKey), revisionContent ?? {})
  const rows = []

  if (page.layout) {
    const changed = !isEqual(
      normalizeLayout(page.layout, before.layout),
      normalizeLayout(page.layout, current?.layout),
    )
    if (changed) {
      rows.push({
        path: 'layout',
        sectionLabel: LAYOUT_LABEL,
        label: LAYOUT_LABEL,
        before: before.layout,
        after: current?.layout,
      })
    }
  }

  for (const [name, section] of Object.entries(page.sections)) {
    for (const [field, schema] of Object.entries(section.fields)) {
      const old = before[name]?.[field]
      const now = current?.[name]?.[field]
      if (isEqual(old, now)) continue
      rows.push({
        path: `${name}.${field}`,
        sectionLabel: section.label,
        label: schema.label,
        before: old,
        after: now,
      })
    }
  }
  return rows
}

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const blank = (value) => value === null || value === undefined || value === ''

/** Judul singkat satu item daftar: isian teks pertama yang terisi. */
function itemTitle(item) {
  if (!isObject(item)) return String(item)
  const named = item.title ?? item.name ?? item.label
  if (!blank(named)) return String(named)
  return Object.values(item).find((value) => typeof value === 'string' && value) ?? 'tanpa judul'
}

/**
 * Teks yang mudah dibaca untuk satu nilai isian.
 * `sections` (opsional) = page.sections, dipakai untuk menamai seksi di Susunan seksi.
 */
export function formatValue(value, sections = {}) {
  if (blank(value)) return EMPTY
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)

  if (Array.isArray(value)) {
    if (!value.length) return EMPTY
    if (value.every((item) => typeof item === 'string')) return value.join(', ')
    // Menu navigasi: { route, label, visible }.
    if (value.every((item) => isObject(item) && 'route' in item && 'label' in item)) {
      return value
        .map((item) => `${item.label}${item.visible === false ? ' (disembunyikan)' : ''}`)
        .join(', ')
    }
    return `${value.length} item: ${value.map(itemTitle).join(', ')}`
  }

  if (isObject(value)) {
    // Susunan seksi: { order, hidden }.
    if (Array.isArray(value.order)) {
      const hidden = value.hidden ?? []
      if (!value.order.length) return EMPTY
      return value.order
        .map((id) => `${sections[id]?.label ?? id}${hidden.includes(id) ? ' (disembunyikan)' : ''}`)
        .join(', ')
    }
    // Gambar: { url, alt }.
    if ('url' in value || 'alt' in value) {
      if (blank(value.url)) return EMPTY
      return blank(value.alt) ? value.url : `${value.alt} (${value.url})`
    }
    return JSON.stringify(value)
  }
  return String(value)
}
