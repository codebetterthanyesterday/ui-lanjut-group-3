import { describe, expect, it } from 'vitest'
import { hasContent, plainText } from '../richText'

describe('hasContent', () => {
  it.each([null, '', '  \n', '## Latar belakang\n\n## Hasil', '#'])('"%s" belum berisi', (text) =>
    expect(hasContent(text)).toBe(false),
  )
  it.each(['Cerita', '## Hasil\n\nAda', '#tagar', '\\# a'])('"%s" sudah berisi', (text) =>
    expect(hasContent(text)).toBe(true),
  )
})

describe('plainText', () => {
  it.each([
    [null, ''],
    ['## Masalah\n\nWarga **sulit** _sekali_.', 'Masalah Warga sulit sekali.'],
    ['- satu\n  1. [dua](https://a.id "x")\n\n> tiga', 'satu dua tiga'],
    ['__tebal__ dan _miring_', 'tebal dan miring'],
    ['```js\nnpm i\n```\n\n---\n\n`a`', 'npm i a'],
    ['\\# 2 \\* 3, a_b, \\_c\\_, R&D', '# 2 * 3, a_b, _c_, R&D'],
    ['**Catatan:**&#105;si, **a**&#8288;*b*', 'Catatan:isi, ab'],
  ])('%j', (source, text) => expect(plainText(source)).toBe(text))
})
