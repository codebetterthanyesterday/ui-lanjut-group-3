/**
 * Menulis isi editor (JSON Tiptap) sebagai Markdown (E14-03).
 * Penulis bawaan Tiptap tidak dipakai karena hasilnya kadang dibaca berbeda oleh situs, misalnya
 * tebal yang menempel ke huruf atau baris lanjutan butir daftar. Pembacanya: App\Support\RichText.
 */

const LETTER = '[^\\s\\p{P}\\p{S}\\p{Co}]'
const re = (source, flags = 'gu') => new RegExp(source, flags)
const isLetter = (char) => re(`^${LETTER}$`, 'u').test(char ?? '')

/* ---------- Isi satu baris: teks, tebal, miring, kode, tautan ---------- */

// Penanda tebal dan miring sementara, supaya tidak tertukar dengan "*" yang diketik penulis.
const MARKS = {
  bold: { open: '\uE000', close: '\uE001', sign: '**' },
  italic: { open: '\uE002', close: '\uE003', sign: '*' },
  // Miring di dalam tebal memakai "_" karena deretan "***" bisa dibaca dengan dua cara.
  nested: { open: '\uE004', close: '\uE005', sign: '_' },
}
const OPEN = '[\uE000\uE002\uE004]'
const CLOSE = '[\uE001\uE003\uE005]'
/** Karakter tak terlihat di antara dua format yang menempel, supaya tandanya tidak menyatu. */
const JOINER = '\u2060'

const entity = (char) => `&#${char.codePointAt(0)};`
const markOf = (node, type) => node.marks?.find((mark) => mark.type === type)

/** Tanda yang diketik penulis tetap menjadi teks, bukan format. */
const escapeText = (text) =>
  text
    .replace(/[\\`*[\]~]/g, '\\$&')
    .replace(/_/g, (sign, i, all) => (isLetter(all[i - 1]) && isLetter(all[i + 1]) ? sign : '\\_'))
    .replace(/&(?=#?\w+;)/g, '&amp;')
    .replace(/<(?=[a-z/!?])/gi, '\\<')

function writeCode(text) {
  const runs = (text.match(/`+/g) ?? []).map((run) => run.length)
  let size = 1
  while (runs.includes(size)) size++
  const fence = '`'.repeat(size)
  const pad = /^`|`$|^ .* $/.test(text) ? ' ' : ''
  return fence + pad + text + pad + fence
}

function linkTarget({ href, title }) {
  const url = href
    .replace(/[\s()<>\\]/g, (char) => `%${char.charCodeAt(0).toString(16).padStart(2, '0')}`)
    .replace(/&(?=#?\w+;)/g, '&amp;')
  return title ? `${url} "${title.replace(/["\\]/g, '\\$&')}"` : url
}

/** Bungkus teks tanpa spasi tepinya; "** kata **" bukan format di Markdown. */
function wrap(text, open, close) {
  const core = text.trim()
  if (!core) return text
  const start = text.indexOf(core)
  return text.slice(0, start) + open + core + close + text.slice(start + core.length)
}

/** Format selalu bersarang dengan urutan sama, jadi yang bertindihan pun tetap terbaca. */
function writeMarks(nodes, types = ['link', 'bold', 'italic'], inBold = false) {
  const [type, ...rest] = types
  if (!type)
    return nodes
      .map((node) =>
        markOf(node, 'code') && node.text.trim() ? writeCode(node.text) : escapeText(node.text),
      )
      .join('')

  const key = (node) => JSON.stringify(markOf(node, type))
  let out = ''
  for (let i = 0, end; i < nodes.length; i = end) {
    end = i + 1
    while (end < nodes.length && key(nodes[end]) === key(nodes[i])) end++
    const mark = markOf(nodes[i], type)
    const inner = writeMarks(nodes.slice(i, end), rest, inBold || Boolean(mark && type === 'bold'))
    if (!mark) {
      out += inner
    } else if (type === 'link') {
      // "!" tepat sebelum tautan akan dibaca sebagai gambar.
      out = out.replace(/!$/, '\\!') + wrap(inner, '[', `](${linkTarget(mark.attrs)})`)
    } else {
      const { open, close } = MARKS[type === 'italic' && inBold ? 'nested' : type]
      out += wrap(inner, open, close)
    }
  }
  return out
}

/**
 * Markdown tidak mengenali penutup tebal pada "**Catatan:**isi" karena tanda baca langsung
 * disambung huruf. Huruf itu ditulis sebagai entitas ("&#105;si"): tampilannya sama.
 */
function writeLine(nodes) {
  const line = writeMarks(nodes)
    .replace(re(`${CLOSE}(?=${OPEN})`), `$&${entity(JOINER)}`)
    .replace(re(`${LETTER}(?=${OPEN}+(?!${LETTER}|${OPEN})|${OPEN}*${MARKS.nested.open})`), entity)
    .replace(
      re(`((?!${LETTER}|${CLOSE}).${CLOSE}+|${MARKS.nested.close}${CLOSE}*)(${LETTER})`),
      (_, before, char) => before + entity(char),
    )
  return Object.values(MARKS).reduce(
    (text, { open, close, sign }) => text.replaceAll(open, sign).replaceAll(close, sign),
    line.trim(),
  )
}

/** Teks di awal baris yang akan dibaca sebagai judul, daftar, kutipan, atau garis. */
const escapeStart = (line) =>
  line
    .replace(/^(?=#{1,6}(\s|$)|[-+](\s|$)|-[-\s]*$|=+$|>)/, '\\')
    .replace(/^(\d{1,9})(?=[.)](\s|$))/, '$1\\')

const clean = (nodes = []) =>
  nodes
    .map((node) =>
      node.type === 'text'
        ? { ...node, text: node.text.replace(/[\uE000-\uE005\u2060]/g, '') }
        : node,
    )
    .filter((node) => node.text !== '')

function writeParagraph(nodes) {
  const lines = [[]]
  for (const node of clean(nodes)) {
    if (node.type === 'hardBreak') lines.push([])
    else lines.at(-1).push(node)
  }
  return lines
    .map((line) => escapeStart(writeLine(line)))
    .join('  \n')
    .replace(/^( {2}\n)+|( {2}\n)+$/g, '')
    .replace(/( {2}\n){2,}/g, '\n\n')
}

function writeHeading({ attrs, content }) {
  // Judul hanya bisa satu baris, dan tanda pagar di ujungnya dianggap penutup.
  const nodes = clean(content).map((node) =>
    node.type === 'hardBreak' ? { type: 'text', text: ' ' } : node,
  )
  const text = writeLine(nodes).replace(/(^|\s)(?=#+$)/, '$1\\')
  return text && `${'#'.repeat(attrs.level)} ${text}`
}

/* ---------- Blok ---------- */

const isInline = (node) => node.type === 'text' || node.type === 'hardBreak'

/** Teks yang berada langsung di dalam blok (mis. bekas gambar) diperlakukan sebagai paragraf. */
function blocksOf(nodes = []) {
  const blocks = []
  let open = null
  for (const node of nodes) {
    if (!isInline(node)) open = null
    else if (!open) blocks.push((open = { type: 'paragraph', content: [] }))
    if (open) open.content.push(node)
    else blocks.push(node)
  }
  return blocks
}

const prefixLines = (text, first, rest) => first + text.replace(/\n(?=[^\n])/g, `\n${rest}`)

function writeItem(node, marker) {
  const body = blocksOf(node.content).reduce((text, child) => {
    const block = writeBlock(child, true)
    if (!text || !block) return text + block
    // Daftar yang tidak mulai dari 1 perlu baris kosong agar tidak dianggap lanjutan paragraf.
    const tight =
      child.type === 'bulletList' || (child.type === 'orderedList' && startOf(child) === 1)
    return text + (tight ? '\n' : '\n\n') + block
  }, '')
  return body && prefixLines(body, marker, ' '.repeat(marker.length))
}

const startOf = (list) => list.attrs?.start ?? 1

function writeList(node) {
  let number = startOf(node)
  return node.content
    .map((item) => {
      const text = writeItem(item, node.type === 'orderedList' ? `${number}. ` : '- ')
      if (text) number++
      return text
    })
    .filter(Boolean)
    .join('\n')
}

/** Pagar blok kode dibuat lebih panjang dari deretan backtick di isinya. */
function writeCodeBlock({ attrs, content = [] }) {
  const code = content.map((node) => node.text).join('')
  const longest = Math.max(2, ...(code.match(/`+/g) ?? []).map((run) => run.length))
  const fence = '`'.repeat(longest + 1)
  return `${fence}${attrs?.language ?? ''}\n${code}\n${fence}`
}

const writeBlocks = (nodes) =>
  blocksOf(nodes)
    .map((node) => writeBlock(node))
    .filter(Boolean)
    .join('\n\n')

function writeBlock(node, inItem = false) {
  switch (node.type) {
    case 'paragraph':
      return writeParagraph(node.content)
    case 'heading':
      return writeHeading(node)
    case 'bulletList':
    case 'orderedList':
      return writeList(node)
    case 'blockquote':
      return writeBlocks(node.content).replace(/^/gm, '> ').replace(/^> $/gm, '>')
    case 'codeBlock':
      return writeCodeBlock(node)
    case 'horizontalRule':
      // "- ---" di dalam butir dibaca sebagai garis, bukan butir.
      return inItem ? '***' : '---'
    default:
      return ''
  }
}

/** Isi editor sebagai Markdown. Dokumen tanpa teks menghasilkan string kosong. */
export const writeMarkdown = (doc) => writeBlocks(doc.content)
