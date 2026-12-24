/** Membaca Markdown dari RichTextEditor tanpa memuat editornya. */

const HEADING = /^ {0,3}#{1,6}(\s|$)/

/** Judul saja, misalnya kerangka yang belum diisi, belum dihitung sebagai cerita. Sama dengan backend. */
export const hasContent = (markdown) =>
  (markdown ?? '').split('\n').some((line) => line.trim() && !HEADING.test(line))

/** Teks satu baris tanpa tanda Markdown, untuk ringkasan singkat. */
export function plainText(markdown) {
  return (markdown ?? '')
    .replace(/^\s*(`{3,}|~{3,}).*$/gm, '')
    .replace(/^[ \t]*(-[ \t]*){3,}$|^[ \t]*\*{3}$/gm, '')
    .replace(/^[ \t]*((>|#{1,6}|[-*+]|\d{1,9}[.)])[ \t]+)+/gm, '')
    .replace(/!?(?<!\\)\[((?:\\.|[^\]\\])*)\]\([^)\s]*(?: "[^"]*")?\)/g, '$1')
    .replace(/\\([^a-z\d\s])|(\*\*|\*|`+|(?<!\w)__|__(?!\w))|(?<!\w)_|_(?!\w)/gi, '$1')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(code))
    .replace(/&amp;/g, '&')
    .replace(/\u2060/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}
