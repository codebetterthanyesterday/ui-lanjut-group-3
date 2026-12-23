import { describe, expect, it } from 'vitest'
import { useSections } from '../useSections'

describe('useSections', () => {
  it('membuka bagian awal, membuka yang diminta, lalu semuanya', () => {
    const { open, allOpen, reveal, toggleAll } = useSections(['info', 'cerita', 'seo'], ['info'])
    expect(open).toEqual({ info: true })

    reveal('seo')
    expect(open.seo).toBe(true)
    expect(allOpen.value).toBe(false)

    toggleAll()
    expect(allOpen.value).toBe(true)
    toggleAll()
    expect(Object.values(open)).toEqual([false, false, false])
  })
})
