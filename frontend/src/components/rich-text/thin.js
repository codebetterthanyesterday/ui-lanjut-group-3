/**
 * Mode `thin` RichTextEditor (E14-05): satu paragraf teks polos dengan satu format, huruf tipis.
 * Nilainya teks CMS berpenanda _kata_, bukan Markdown.
 */
import { Extension, Mark, Node } from '@tiptap/vue-3'
import { Fragment, Slice } from '@tiptap/pm/model'
import { Plugin } from '@tiptap/pm/state'
import StarterKit from '@tiptap/starter-kit'
import { parseThin, writeThin } from '@/content/thin'

const Thin = Mark.create({
  name: 'thin',
  parseHTML: () => [{ tag: 'span.thin' }],
  renderHTML: () => ['span', { class: 'thin' }, 0],
})

/** Tempelan apa pun menjadi satu baris; hanya huruf tipis yang dipertahankan. */
function toLine(slice, schema) {
  const parts = []
  slice.content.descendants((node) => {
    if (node.isTextblock && parts.length) parts.push(schema.text(' '))
    if (node.isText) parts.push(schema.text(node.text.replace(/\s+/g, ' '), node.marks))
  })
  return new Slice(Fragment.from(parts), 0, 0)
}

const OneLine = Extension.create({
  name: 'oneLine',
  addKeyboardShortcuts() {
    const stop = () => true
    return { Enter: stop, 'Shift-Enter': stop, 'Mod-Enter': stop }
  },
  addProseMirrorPlugins() {
    const { schema } = this.editor
    return [new Plugin({ props: { transformPasted: (slice) => toLine(slice, schema) } })]
  },
})

const OFF = [
  'blockquote',
  'bold',
  'bulletList',
  'code',
  'codeBlock',
  'dropcursor',
  'gapcursor',
  'hardBreak',
  'heading',
  'horizontalRule',
  'italic',
  'link',
  'listItem',
  'listKeymap',
  'orderedList',
  'strike',
  'trailingNode',
  'underline',
]

export const thinExtensions = () => [
  Node.create({ name: 'doc', topNode: true, content: 'paragraph' }),
  StarterKit.configure({
    document: false,
    ...Object.fromEntries(OFF.map((name) => [name, false])),
  }),
  Thin,
  OneLine,
]

/** Baris baru di isi lama tampil sebagai spasi di situs, jadi di editor juga begitu. */
export const thinDocument = (text) => ({
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: parseThin(text.replace(/\s*\n\s*/g, ' ')).map(({ value, thin }) => ({
        type: 'text',
        text: value,
        ...(thin && { marks: [{ type: 'thin' }] }),
      })),
    },
  ],
})

export const toThinText = (editor) =>
  writeThin(
    (editor.getJSON().content[0].content ?? []).map(({ text, marks }) => ({
      value: text,
      thin: Boolean(marks?.length),
    })),
  )

/** Pilihan tanpa spasi di tepinya, karena spasi tidak ikut ditandai tipis. */
function trimmed({ doc, selection: { from, to } }) {
  const text = doc.textBetween(from, to)
  if (!text.trim()) return { from, to }
  return {
    from: from + text.length - text.trimStart().length,
    to: to - (text.length - text.trimEnd().length),
  }
}

export function isThin(editor) {
  const { from, to } = trimmed(editor.state)
  if (from === to) return editor.isActive('thin')
  // Spasi biasa di antara dua kata tipis tidak terlihat bedanya, jadi tidak dihitung.
  const words = []
  editor.state.doc.nodesBetween(from, to, (node) => {
    if (node.isText && node.text.trim()) words.push(node.marks.length > 0)
  })
  return words.length > 0 && words.every(Boolean)
}

/** Pilihan yang baru sebagian tipis dijadikan tipis seluruhnya. */
export const toggleThin = (chain, editor) =>
  chain.setTextSelection(trimmed(editor.state))[isThin(editor) ? 'unsetMark' : 'setMark']('thin')
