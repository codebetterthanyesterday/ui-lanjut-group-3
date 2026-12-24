/**
 * Jembatan Markdown dan Tiptap untuk RichTextEditor (E14-02).
 * Aturannya mengikuti App\Support\RichText di backend: format yang tidak didukung
 * dibiarkan sebagai teks, supaya isi lama tidak hilang saat dibuka lalu disimpan.
 */
import StarterKit from '@tiptap/starter-kit'
import { Markdown } from '@tiptap/markdown'

/** Sama dengan daftar izin di backend: tautan web, email, dan alamat di situs ini. */
const SAFE_URL = /^(https?:\/\/|mailto:|\/|#)/i

const FULL_ONLY = ['heading', 'blockquote', 'code', 'codeBlock', 'horizontalRule']
const skip = () => undefined

/** Matikan sintaks yang tidak didukung. Tanpa ini Tiptap membuang isinya. */
function limitSyntax(marked, full) {
  const base = marked.Tokenizer.prototype
  const safe = (token) =>
    token?.type === 'link' && !SAFE_URL.test(token.href)
      ? { type: 'text', raw: token.raw, text: token.text }
      : token

  // Pembaca daftar bernomor bawaan Tiptap meratakan daftar campuran; milik marked sudah benar.
  const { extensions } = marked.defaults
  if (extensions?.block) extensions.block = []

  marked.use({
    tokenizer: {
      html: skip,
      tag: skip,
      table: skip,
      del: skip,
      url: skip,
      def: skip,
      link(src) {
        return safe(base.link.call(this, src))
      },
      autolink(src) {
        return safe(base.autolink.call(this, src))
      },
      // "- [x] tugas" tetap butir biasa; penanda checklist hanya dikenali pada mode gfm.
      list(src) {
        const options = this.options
        this.options = { ...options, gfm: false }
        try {
          const token = base.list.call(this, src)
          // Tiptap membaca teks polos di butir sebagai teks mentah, tetapi paragraf dengan benar.
          for (const child of token?.items.flatMap((item) => item.tokens) ?? [])
            if (child.type === 'text') child.type = 'paragraph'
          return token
        } finally {
          this.options = options
        }
      },
      ...(full
        ? {
            // Halaman sudah punya h1, dan editor hanya mengenal h2 serta h3.
            heading(src) {
              const token = base.heading.call(this, src)
              return token && { ...token, depth: Math.min(Math.max(token.depth, 2), 3) }
            },
            lheading(src) {
              const token = base.lheading.call(this, src)
              return token && { ...token, depth: 2 }
            },
          }
        : {
            heading: skip,
            lheading: skip,
            blockquote: skip,
            code: skip,
            fences: skip,
            codespan: skip,
            hr: skip,
          }),
    },
  })
}

/** Penulis butir bawaan Tiptap tidak mengindentasi baris lanjutan, sehingga isinya keluar dari butir. */
function renderListItem(node, helpers, context) {
  const start = context.meta?.parentAttrs?.start ?? 1
  const marker = context.parentType === 'orderedList' ? `${start + context.index}. ` : '- '
  const indent = ' '.repeat(marker.length)
  const body = (node.content ?? [])
    .map((child, i) => {
      const separator = i === 0 ? '' : child.type.endsWith('List') ? '\n' : '\n\n'
      return separator + helpers.renderChildren([child])
    })
    .join('')
  return marker + body.replace(/\n(?=[^\n])/g, `\n${indent}`)
}

const Kit = StarterKit.extend({
  addExtensions() {
    return this.parent().map((extension) =>
      extension.name === 'listItem'
        ? extension.extend({ renderMarkdown: renderListItem })
        : extension,
    )
  },
})

export function createExtensions(full) {
  return [
    Kit.configure({
      underline: false,
      strike: false,
      link: {
        openOnClick: false,
        defaultProtocol: 'https',
        isAllowedUri: (url) => SAFE_URL.test(url ?? ''),
      },
      ...(full
        ? { heading: { levels: [2, 3] } }
        : Object.fromEntries(FULL_ONLY.map((name) => [name, false]))),
    }),
    Markdown.extend({
      onBeforeCreate() {
        this.parent?.()
        limitSyntax(this.editor.markdown.instance, full)
      },
    }).configure({ markedOptions: { gfm: true, breaks: true } }),
  ]
}

// Penanda sementara untuk garis miring terbalik; Tiptap akan menggandakannya bila ditulis langsung.
const ESCAPE = '\uE000'

/** Awal baris yang akan dibaca sebagai judul, daftar, atau garis bila tidak di-escape. */
function escapeLineStart(text) {
  return text
    .replace(/^[ \t]+/, '')
    .replace(/^(?=#{1,6}(\s|$)|[-+](\s|$)|(-{2,}|=+)\s*$)/, ESCAPE)
    .replace(/^(\d{1,9})(?=[.)](\s|$))/, `$1${ESCAPE}`)
}

const isBlank = (node) =>
  node.type === 'paragraph' &&
  !(node.content ?? []).some((child) => child.type !== 'hardBreak' && child.text?.trim())

function prepare(node) {
  if (!node.content) return node
  let content = node.content.map(prepare)
  if (node.type === 'paragraph') {
    content = content.map((child, i) =>
      child.type === 'text' &&
      !child.marks?.length &&
      (i === 0 || content[i - 1].type === 'hardBreak')
        ? { ...child, text: escapeLineStart(child.text) }
        : child,
    )
  } else if (node.type === 'heading') {
    // Judul Markdown hanya bisa satu baris.
    content = content.map((child) =>
      child.type === 'hardBreak' ? { type: 'text', text: ' ' } : child,
    )
  } else if (node.type === 'doc' || node.type === 'blockquote') {
    content = content.filter((child) => !isBlank(child))
  } else if (node.type === 'listItem' && content.length > 1 && isBlank(content[0])) {
    // Paragraf kosong ini tambahan editor; bila ikut ditulis, blok sesudahnya keluar dari butir.
    content = content.slice(1)
  }
  return { ...node, content }
}

/** Isi editor sebagai Markdown. Dokumen tanpa teks menghasilkan string kosong. */
export function toMarkdown(editor) {
  const doc = prepare(editor.getJSON())
  if (!doc.content?.length) return ''
  return editor.markdown.serialize(doc).replaceAll(ESCAPE, '\\').trim()
}

/** Judul dari dokumen lain (mis. Word) disesuaikan ke tingkat yang ada di editor. */
export const mapPastedHeadings = (html) =>
  html.replace(/<(\/?)h1\b/gi, '<$1h2').replace(/<(\/?)h[4-6]\b/gi, '<$1h3')

/** Alamat dari isian tautan, dilengkapi skemanya. String kosong berarti tidak boleh dipakai. */
export function normalizeLink(value) {
  const input = value.trim()
  if (!input || /\s/.test(input)) return ''
  const candidate = /^[a-z][a-z\d+.-]*:(?!\d)/i.test(input)
    ? input
    : /^[^/@]+@[^/@]+\.[^/@]+$/.test(input)
      ? `mailto:${input}`
      : `https://${input}`
  if (/^mailto:[^@]+@[^@]+$/i.test(candidate)) return candidate
  if (!/^https?:\/\//i.test(candidate) || !URL.canParse(candidate)) return ''
  return /^(localhost$|[^.].*\.[^.])/.test(new URL(candidate).hostname) ? candidate : ''
}
