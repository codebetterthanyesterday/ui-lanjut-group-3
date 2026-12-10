import { describe, expect, it } from 'vitest'
import { normalizeLayout, visibleSections } from '@/content/layout'

const IDS = ['a', 'b', 'c']

describe('susunan seksi', () => {
  it('tanpa layout tersimpan memakai urutan bawaan', () => {
    expect(normalizeLayout(IDS, null)).toEqual({ order: IDS, hidden: [] })
  })

  it('membuang seksi asing & duplikat, seksi baru ditambahkan di akhir', () => {
    expect(normalizeLayout(IDS, { order: ['c', 'x', 'c', 'a'], hidden: ['x', 'a', 'a'] })).toEqual({
      order: ['c', 'a', 'b'],
      hidden: ['a'],
    })
  })

  it('visibleSections mengikuti urutan dan melewati yang disembunyikan', () => {
    expect(visibleSections(IDS, { order: ['b', 'a', 'c'], hidden: ['a'] })).toEqual(['b', 'c'])
  })
})
