import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import RichText from '../RichText.vue'

describe('RichText', () => {
  it('menampilkan HTML dari API', () => {
    const wrapper = mount(RichText, { props: { html: '<h2>Masalah</h2>', text: '## Masalah' } })
    expect(wrapper.find('h2').text()).toBe('Masalah')
    expect(wrapper.text()).not.toContain('##')
  })

  it('tanpa HTML, teks tampil apa adanya dan tidak pernah menjadi elemen', () => {
    const wrapper = mount(RichText, { props: { text: 'satu\n<img src=x onerror=alert(1)>' } })
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.element.textContent).toBe('satu\n<img src=x onerror=alert(1)>')
    expect(wrapper.classes()).toContain('plain')
  })

  it('tidak merender apa pun bila keduanya kosong', () => {
    expect(
      mount(RichText, { props: { html: null, text: null } })
        .find('.rich-text')
        .exists(),
    ).toBe(false)
  })
})
