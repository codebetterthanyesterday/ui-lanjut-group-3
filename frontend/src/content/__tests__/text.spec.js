import { describe, expect, it } from 'vitest'
import { fillText, splitText } from '../text'

describe('penanda teks CMS', () => {
  it('fillText mengganti penanda yang dikenal dan membiarkan yang lain', () => {
    expect(fillText('Hubungi {nama} di {kota}', { nama: 'Yudi' })).toBe('Hubungi Yudi di {kota}')
    expect(fillText('{n} karya', { n: 0 })).toBe('0 karya')
    expect(fillText(null, { nama: 'x' })).toBe('')
  })

  it('splitText memecah teks di sekitar penanda pertama', () => {
    expect(splitText('Profil “{slug}” tidak ada', 'slug')).toEqual({
      before: 'Profil “',
      after: '” tidak ada',
      found: true,
    })
    expect(splitText('Tanpa penanda', 'slug')).toEqual({
      before: 'Tanpa penanda',
      after: '',
      found: false,
    })
  })
})
