import { describe, expect, it } from 'vitest'
import { reactive } from 'vue'
import { clone, diffContent, getPath, isEqual } from '@/content/diff'

const defaults = {
  hero: { title: 'Kami', lede: 'Bawaan', since: 2024 },
  stack: { items: ['Vue', 'Laravel'] },
}

describe('diffContent', () => {
  it('mengembalikan undefined bila semua isian sama dengan bawaan', () => {
    expect(diffContent(defaults, clone(defaults))).toBeUndefined()
  })

  it('hanya menyimpan isian yang berbeda dari bawaan', () => {
    const values = clone(defaults)
    values.hero.lede = 'Baru'
    expect(diffContent(defaults, values)).toEqual({ hero: { lede: 'Baru' } })
  })

  it('mengirim daftar utuh bila satu itemnya berubah', () => {
    const values = clone(defaults)
    values.stack.items.push('Vite')
    expect(diffContent(defaults, values)).toEqual({ stack: { items: ['Vue', 'Laravel', 'Vite'] } })
  })

  it('isian kosong tetap dikirim karena berarti disembunyikan', () => {
    const values = clone(defaults)
    values.hero.title = ''
    expect(diffContent(defaults, values)).toEqual({ hero: { title: '' } })
  })
})

describe('utilitas lain', () => {
  it('clone menyalin objek reaktif tanpa berbagi referensi', () => {
    const source = reactive({ a: { b: [1] } })
    const copy = clone(source)
    copy.a.b.push(2)
    expect(source.a.b).toEqual([1])
  })

  it('isEqual membandingkan isi, null sama dengan undefined', () => {
    expect(isEqual({ a: [1] }, { a: [1] })).toBe(true)
    expect(isEqual(null, undefined)).toBe(true)
    expect(isEqual('a', 'b')).toBe(false)
  })

  it('getPath membaca jalur bertitik termasuk indeks daftar', () => {
    expect(getPath({ s: { items: [{ t: 'x' }] } }, 's.items.0.t')).toBe('x')
    expect(getPath({}, 'a.b')).toBeUndefined()
  })
})
