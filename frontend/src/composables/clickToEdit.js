import { collectTexts, findField, findFieldContaining } from '@/content/fieldMatch'

/**
 * Klik-untuk-ubah di pratinjau editor (E9-19, Modul 5 & 6).
 * Hanya berjalan di dalam iframe pratinjau (dipanggil dari startPreviewListener):
 * - Elemen yang teksnya berasal dari CMS diberi atribut data-cms-field="halaman:jalur"
 *   (otomatis, dicocokkan dari isi konten), lalu disorot saat kursor lewat.
 * - Klik pada teks itu tidak menjalankan tautan/tombol, melainkan mengirim pesan
 *   { type: 'cms:focus-field', key, path } ke editor, yang memfokuskan isiannya.
 * Pengunjung biasa tidak pernah menjalankan kode ini.
 */
export const PREVIEW_FOCUS = 'cms:focus-field'

const ATTR = 'data-cms-field'
const SKIP = 'script, style, noscript, svg, iframe, textarea, input, select'

/** Pilih isian untuk elemen + teks yang diklik. Dipisah agar mudah diuji. */
export function resolveClick(target, textNode, entries) {
  // 1) Potongan teks yang diklik persis sama dengan satu isian (judul bertingkat, dsb.).
  const exact = textNode ? findField(textNode.textContent, entries) : null
  if (exact) return exact
  // 2) Elemen bertanda terdekat.
  const marked = target?.closest?.(`[${ATTR}]`)
  if (marked) {
    const value = marked.getAttribute(ATTR)
    const at = value.indexOf(':')
    return { key: value.slice(0, at), path: value.slice(at + 1) }
  }
  // 3) Potongan dari teks panjang (mis. paragraf dengan _huruf tipis_).
  return textNode ? findFieldContaining(textNode.textContent, entries) : null
}

const ownText = (el) =>
  [...el.childNodes]
    .filter((node) => node.nodeType === 3)
    .map((node) => node.textContent)
    .join('')

/** Tandai elemen terdalam yang seluruh teksnya sama dengan satu isian. */
export function annotate(root, entries) {
  for (const el of root.querySelectorAll(`[${ATTR}][data-cms-auto]`)) {
    el.removeAttribute(ATTR)
    el.removeAttribute('data-cms-auto')
  }
  const elements = [...root.querySelectorAll('body *')].filter((el) => !el.closest(SKIP))
  const marked = []
  // Dari yang terdalam: induk dilewati bila anaknya sudah mewakili teks yang sama.
  for (const el of elements.reverse()) {
    if (el.hasAttribute(ATTR)) continue
    const text = el.textContent
    if (!text || text.length > 2000) continue
    // Seluruh teks elemen, atau teks miliknya sendiri saja (mis. <b><i>1</i>Judul langkah</b>).
    const field = findField(text, entries) ?? findField(ownText(el), entries)
    if (!field) continue
    if (marked.some((child) => el.contains(child) && child.textContent.trim() === text.trim())) {
      continue
    }
    el.setAttribute(ATTR, `${field.key}:${field.path}`)
    el.setAttribute('data-cms-auto', '')
    marked.push(el)
  }
  return marked.length
}

function textNodeAt(win, event) {
  const doc = win.document
  if (doc.caretPositionFromPoint) {
    const pos = doc.caretPositionFromPoint(event.clientX, event.clientY)
    if (pos?.offsetNode?.nodeType === 3) return pos.offsetNode
  } else if (doc.caretRangeFromPoint) {
    const range = doc.caretRangeFromPoint(event.clientX, event.clientY)
    if (range?.startContainer?.nodeType === 3) return range.startContainer
  }
  const target = event.target
  return target?.childNodes?.length === 1 && target.firstChild.nodeType === 3
    ? target.firstChild
    : null
}

const STYLE = `
[${ATTR}] { cursor: pointer; }
[${ATTR}]:hover { outline: 2px dashed var(--color-accent-blue); outline-offset: 3px; border-radius: var(--radius-sm); }
`

export function startClickToEdit(win, getContents) {
  const doc = win.document
  const entries = () => getContents().flatMap(([key, content]) => collectTexts(key, content))

  const style = doc.createElement('style')
  style.setAttribute('data-cms-preview', '')
  style.textContent = STYLE
  doc.head.appendChild(style)

  let frame = 0
  const refresh = () => {
    if (frame) return
    frame = win.requestAnimationFrame(() => {
      frame = 0
      observer.disconnect()
      annotate(doc, entries())
      observer.observe(doc.body, { childList: true, subtree: true, characterData: true })
    })
  }
  const observer = new win.MutationObserver(refresh)
  observer.observe(doc.body, { childList: true, subtree: true, characterData: true })
  refresh()

  const onClick = (event) => {
    const field = resolveClick(event.target, textNodeAt(win, event), entries())
    if (!field) return
    event.preventDefault()
    event.stopPropagation()
    win.parent.postMessage(
      { type: PREVIEW_FOCUS, key: field.key, path: field.path },
      win.location.origin,
    )
  }
  doc.addEventListener('click', onClick, true)

  return () => {
    observer.disconnect()
    win.cancelAnimationFrame(frame)
    doc.removeEventListener('click', onClick, true)
    style.remove()
  }
}
