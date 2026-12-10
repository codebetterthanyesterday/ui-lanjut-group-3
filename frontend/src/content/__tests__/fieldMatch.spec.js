import { describe, expect, it } from 'vitest'
import { collectTexts, findField, findFieldContaining, normalizeText } from '../fieldMatch'

const content = {
  hero: { title_lead: 'Kami', lede: 'Enam mahasiswa, _satu_ studio.', empty: '' },
  values: { title: 'Cara', title_thin: 'kerja', items: [{ title: 'Riset' }, { title: 'Desain' }] },
  form: { unavailable: 'Hubungi {nama} lewat {tim}.' },
  year: 2024,
}
const entries = collectTexts('about', content)

describe('pencocokan teks ke isian CMS', () => {
  it('normalizeText membuang penanda _tipis_ dan spasi', () => {
    expect(normalizeText(' Enam  mahasiswa, _satu_ studio.\n')).toBe('Enammahasiswa,satustudio.')
  })

  it('collectTexts mendaftar semua teks dengan jalur bertitik, termasuk indeks daftar', () => {
    const paths = entries.map((entry) => entry.path)
    expect(paths).toContain('hero.lede')
    expect(paths).toContain('values.items.1.title')
    expect(paths).not.toContain('hero.empty')
    expect(paths).not.toContain('year')
    expect(entries.every((entry) => entry.key === 'about')).toBe(true)
  })

  it('judul dua bagian dikenali dari gabungannya dan menunjuk ke title', () => {
    expect(findField('Cara kerja', entries)).toMatchObject({ path: 'values.title' })
    expect(findField('kerja', entries)).toMatchObject({ path: 'values.title_thin' })
  })

  it('cocok persis, mengabaikan spasi dan penanda tipis', () => {
    expect(findField('Enam mahasiswa, satu studio.', entries)).toMatchObject({ path: 'hero.lede' })
    expect(findField('Riset', entries)).toMatchObject({ path: 'values.items.0.title' })
    expect(findField('Riset lanjutan', entries)).toBeNull()
    expect(findField('   ', entries)).toBeNull()
  })

  it('penanda {nama} cocok dengan teks apa pun di posisinya', () => {
    expect(findField('Hubungi Yudi lewat 3s Studio.', entries)).toMatchObject({
      path: 'form.unavailable',
    })
    expect(findField('Hubungi lewat.', entries)).toBeNull()
  })

  it('findFieldContaining mencari potongan teks panjang', () => {
    expect(findFieldContaining('Enam mahasiswa,', entries)).toMatchObject({ path: 'hero.lede' })
    expect(findFieldContaining('Enam', entries)).toBeNull() // terlalu pendek untuk ditebak
  })
})
