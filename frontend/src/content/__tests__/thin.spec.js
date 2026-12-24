import { describe, expect, it } from 'vitest'
import { parseThin, writeThin } from '../thin'

const thin = (value) => ({ value, thin: true })
const plain = (value) => ({ value, thin: false })

describe('penanda huruf tipis', () => {
  it.each([
    'Mulai dari _pertanyaan_ yang _rapi._',
    '_awal_ lalu akhir',
    'nama_file saja',
    'tanpa penanda',
    '',
  ])('isi lama "%s" tertulis kembali sama persis', (text) =>
    expect(writeThin(parseThin(text))).toBe(text),
  )

  it('spasi di tepi huruf tipis dikeluarkan, potongan bersebelahan disatukan', () => {
    expect(writeThin([plain('a'), thin(' dua '), thin('kata '), plain('b')])).toBe('a _dua kata_ b')
    expect(writeThin([plain('a'), thin(' '), plain('b')])).toBe('a b')
  })

  it.each([
    [[plain('nama_file dan '), thin('tipis')]],
    [[plain('a_b_c')]],
    [[thin('snake_case'), plain('_x')]],
    [[plain('_'), thin('_'), plain('__')]],
  ])('garis bawah dari teks tetap terbaca sebagai teks: %j', (parts) => {
    const text = writeThin(parts)
    expect(parseThin(text)).toEqual(parts)
    expect(text).not.toContain('\\')
  })

  it('potongan acak selalu terbaca kembali sama', () => {
    let seed = 7
    const next = (n) => (seed = (seed * 48271) % 2147483647) % n
    for (let i = 0; i < 2000; i++) {
      const parts = Array.from({ length: 1 + next(5) }, (_, k) => ({
        value: Array.from({ length: 1 + next(4) }, () => 'ab_ .'[next(5)]).join(''),
        thin: (k + i) % 2 === 1,
      }))
      const text = writeThin(parts)
      expect(writeThin(parseThin(text))).toBe(text)
      const value = (list) => list.map((part) => part.value).join('')
      expect(value(parseThin(text))).toBe(value(parts))
    }
  })
})
