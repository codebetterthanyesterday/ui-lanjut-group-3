import cases from '../../../../../backend/tests/Fixtures/rich-text.json'
import { afterEach, describe, expect, it } from 'vitest'
import { Editor } from '@tiptap/vue-3'
import { createExtensions, mapPastedHeadings, normalizeLink, toMarkdown } from '../markdown'

// jsdom belum punya ClipboardEvent, sedangkan ProseMirror membuatnya saat menempel.
globalThis.ClipboardEvent ??= class extends Event {}

let editor
afterEach(() => editor?.destroy())

function open(markdown, full = true) {
  editor?.destroy()
  editor = new Editor({
    extensions: createExtensions(full),
    editorProps: { transformPastedHTML: mapPastedHeadings },
  })
  editor.commands.setContent(markdown, { contentType: 'markdown' })
  return editor
}
const roundTrip = (markdown, full) => toMarkdown(open(markdown, full))
const typed = (text, full = true) => {
  open('', full)
  editor.commands.setContent({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
  })
  return toMarkdown(editor)
}

describe('Markdown di mode full', () => {
  it.each([
    ['judul', '## Masalah'],
    ['subjudul', '### Rincian'],
    ['tebal dan miring', '**kuat** dan *pelan*'],
    ['tautan', '[web](https://contoh.com)'],
    ['tautan email', '[surel](mailto:a@contoh.com)'],
    ['tautan situs', '[karya](/projects)'],
    ['daftar bersarang', '- a\n  - b\n- c'],
    ['daftar bernomor', '1. satu\n2. dua'],
    ['daftar campuran', '1. a\n   - b\n     1. c\n2. d'],
    ['format di dalam butir', '1. a [b](https://contoh.com) **c**\n   - d *e*\n2. `f`'],
    ['format di butir longgar', '- a\n\n  b [c](https://contoh.com)\n- **d**'],
    ['kutipan', '> kata'],
    ['kode sebaris', '`a<b>`'],
    ['blok kode', '```\na < b\n\n\nc\n```'],
    ['garis pemisah', 'a\n\n---\n\nb'],
  ])('mempertahankan %s', (_, markdown) => {
    expect(roundTrip(markdown)).toBe(markdown)
  })

  it('menyesuaikan tingkat judul lain tanpa membuangnya', () => {
    expect(roundTrip('# Satu\n\n#### Empat')).toBe('## Satu\n\n### Empat')
  })
})

describe('Struktur', () => {
  it('format di dalam butir menjadi elemen, bukan teks', () => {
    open('1. a [b](https://contoh.com)\n   - **c**\n\n> - *d*')
    const box = document.createElement('div')
    box.innerHTML = editor.getHTML()
    expect(box.querySelector('ol > li > p > a').textContent).toBe('b')
    expect(box.querySelector('ol ul strong').textContent).toBe('c')
    expect(box.querySelector('blockquote li em').textContent).toBe('d')
  })

  it('checklist mempertahankan butir bersarangnya', () => {
    open('- [x] beli\n  - susu\n- [ ] jual')
    expect(editor.getText({ blockSeparator: '|' })).toMatch(/\[x\] beli\|+susu\|+\[ \] jual/)
  })
})

describe('Isi yang tidak didukung tetap ada sebagai teks', () => {
  it.each([true, false])('tabel, HTML, checklist, dan coretan (full: %s)', (full) => {
    const text = (markdown) => {
      open(markdown, full)
      return editor.getText({ blockSeparator: '\n' })
    }
    expect(text('| a | b |\n|---|---|\n| 1 | 2 |')).toContain('| 1 | 2 |')
    expect(text('<script>alert(1)</script>')).toBe('<script>alert(1)</script>')
    expect(text('List<String> dan <b>x</b>')).toBe('List<String> dan <b>x</b>')
    expect(text('- [x] beli\n- [ ] jual')).toContain('[x] beli')
    expect(text('~~coret~~')).toBe('~~coret~~')
  })

  it('mode compact tidak mengosongkan isi berjudul, berkutip, atau berkode', () => {
    const markdown = '## Masalah\n\n> kata\n\n```\nkode\n```\n\n`npm`\n\nJudul\n---\n\nakhir'
    open(markdown, false)
    const text = editor.getText({ blockSeparator: '\n' })
    for (const part of ['## Masalah', '> kata', 'kode', '`npm`', 'Judul', 'akhir'])
      expect(text).toContain(part)
    // Yang terlihat di editor sama dengan yang terbaca setelah disimpan.
    const saved = toMarkdown(editor)
    open(saved, false)
    expect(editor.getText({ blockSeparator: '\n' })).toBe(text)
  })

  it('membuang alamat berbahaya, bukan teksnya', () => {
    expect(roundTrip('[klik](javascript:alert) dan <javascript:x>')).toBe('klik dan javascript:x')
    expect(roundTrip('[klik](data:text/html,x)')).toBe('klik')
  })
})

describe('Teks polos', () => {
  it('mempertahankan baris baru tunggal', () => {
    open('satu\ndua')
    expect(editor.getHTML()).toContain('satu<br>dua')
    expect(toMarkdown(editor)).toBe('satu  \ndua')
  })

  it.each([
    '# pagar',
    '1. angka',
    '- strip',
    '+ plus',
    '---',
    '2 * 3 * 4',
    'snake_case_nama',
    '<b>x</b>',
    '[a](b)',
    'C:\\dir\\*',
    '    menjorok',
    'https://contoh.com/a_b_c',
  ])('teks "%s" tidak berubah menjadi format setelah disimpan', (text) => {
    for (const full of [true, false]) {
      open(typed(text, full), full)
      expect(editor.getText({ blockSeparator: '\n' }).trimEnd()).toBe(text.trimStart())
      expect(editor.getJSON().content[0].type).toBe('paragraph')
    }
  })

  it('paragraf kosong tidak ikut disimpan', () => {
    open('')
    expect(toMarkdown(editor)).toBe('')
    editor.commands.setContent('<p></p><p>a</p><p></p><p> </p><p>b</p><p></p>')
    expect(toMarkdown(editor)).toBe('a\n\nb')
  })
})

describe('Isi butir daftar', () => {
  it.each([
    ['baris baru di butir bernomor', '1. satu\n   dua\n2. tiga', ['satu', 'dua', 'tiga']],
    ['baris baru di butir biasa', '- satu\n  dua\n- tiga', ['satu', 'dua', 'tiga']],
    [
      'blok kode di awal butir',
      '1. ```\n   satu\n   dua\n   ```\n2. tiga',
      ['satu', 'dua', 'tiga'],
    ],
    ['nomor dua digit', '9. a\n10. satu\n    dua\n\n    tiga', ['satu', 'dua', 'tiga']],
    ['daftar di awal butir', '- - satu\n  - dua\n- tiga', ['satu', 'dua', 'tiga']],
  ])('%s tetap di dalam butirnya setelah disimpan ulang', (_, source, words) => {
    open(source)
    const saved = toMarkdown(editor)
    for (const word of words) expect(saved).toContain(word)
    open(saved)
    const [list, ...rest] = editor.getJSON().content
    expect(list.type).toMatch(/List$/)
    // Hanya boleh ada baris kosong penutup dari editor sesudah daftar.
    expect(rest.every((node) => node.type === 'paragraph' && !node.content)).toBe(true)
    expect(toMarkdown(editor)).toBe(saved)
  })
})

describe('Tempelan', () => {
  const word =
    '<html><head><style>p{color:red}</style></head><body><h1 style="color:red">Judul</h1>' +
    '<p class="MsoNormal"><b>Tebal</b> <u>garis</u> <s>coret</s> <span style="color:red">warna</span><o:p></o:p></p>' +
    '<img src="x.png"><ul><li>butir</li></ul><p><a href="javascript:x">jahat</a></p></body></html>'

  it('hanya menyisakan format yang didukung', () => {
    open('')
    editor.view.pasteHTML(word)
    expect(toMarkdown(editor)).toBe('## Judul\n\n**Tebal** garis coret warna\n\n- butir\n\njahat')
  })

  it('di mode compact judul menjadi paragraf', () => {
    open('', false)
    editor.view.pasteHTML(word)
    expect(toMarkdown(editor)).toBe('Judul\n\n**Tebal** garis coret warna\n\n- butir\n\njahat')
  })
})

describe('normalizeLink', () => {
  it.each([
    ['https://contoh.com/a', 'https://contoh.com/a'],
    ['contoh.com', 'https://contoh.com'],
    ['localhost:5173/team', 'https://localhost:5173/team'],
    ['a@contoh.com', 'mailto:a@contoh.com'],
    ['mailto:a@contoh.com', 'mailto:a@contoh.com'],
  ])('%s menjadi %s', (input, output) => expect(normalizeLink(input)).toBe(output))

  it.each([
    '',
    ' ',
    'contoh',
    'dua kata.com',
    'javascript:alert(1)',
    'data:text/html,x',
    'ftp://a.com',
    'https://',
    '/projects',
  ])('menolak "%s"', (input) => expect(normalizeLink(input)).toBe(''))
})

describe('Kesamaan dengan konverter di backend', () => {
  it.each(cases)('$nama', ({ markdown, html }) => {
    open(markdown)
    expect(toMarkdown(editor)).toBe(markdown)
    const text = (source) => {
      const box = document.createElement('div')
      box.innerHTML = source
      return [...box.querySelectorAll('strong, em, code, h2, li, blockquote')].map(
        (el) => el.tagName + el.textContent.replace(/\s+/g, ''),
      )
    }
    expect(text(editor.getHTML())).toEqual(text(html))
  })
})
