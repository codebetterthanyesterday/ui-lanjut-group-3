import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import LogoMark from '../LogoMark.vue'

describe('LogoMark', () => {
  it('dekoratif: disembunyikan dari pembaca layar', () => {
    expect(mount(LogoMark).attributes('aria-hidden')).toBe('true')
  })

  it('dua logo di satu halaman memakai id gradien berbeda dan setiap fill punya gradiennya', () => {
    const wrapper = mount({
      components: { LogoMark },
      template: '<div><LogoMark /><LogoMark /></div>',
    })
    const ids = wrapper.findAll('linearGradient').map((g) => g.attributes('id'))
    expect(new Set(ids).size).toBe(ids.length)

    const fills = wrapper.findAll('path[fill^="url"]').map((p) => p.attributes('fill').slice(5, -1))
    expect(fills.length).toBeGreaterThan(0)
    expect(fills.every((id) => ids.includes(id))).toBe(true)
  })
})
