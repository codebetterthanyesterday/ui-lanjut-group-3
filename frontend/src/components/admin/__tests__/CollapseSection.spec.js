import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import CollapseSection from '../CollapseSection.vue'

describe('CollapseSection', () => {
  it('v-model:open mengatur aria-expanded; ringkasan hanya tampil saat tertutup', async () => {
    const wrapper = mount(CollapseSection, {
      props: { title: 'Cerita', summary: 'Vue, Laravel' },
      slots: { default: '<input />' },
    })
    const button = wrapper.find('h2 button')
    expect(button.attributes('aria-expanded')).toBe('false')
    expect(button.text()).toContain('Vue, Laravel')
    expect(wrapper.find('input').exists()).toBe(true)

    await button.trigger('click')
    expect(wrapper.emitted('update:open')[0]).toEqual([true])
    expect(button.attributes('aria-expanded')).toBe('true')
    expect(button.text()).not.toContain('Vue, Laravel')
    expect(wrapper.find(`[id="${button.attributes('aria-controls')}"]`).exists()).toBe(true)
  })

  it('menandai bagian yang berisi galat', () => {
    const wrapper = mount(CollapseSection, { props: { title: 'SEO', invalid: true } })
    expect(wrapper.text()).toContain('Perlu diperbaiki')
  })
})
