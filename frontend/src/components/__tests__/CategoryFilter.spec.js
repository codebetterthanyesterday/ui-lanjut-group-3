import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import CategoryFilter from '../CategoryFilter.vue'

describe('CategoryFilter', () => {
  it('menandai opsi aktif dan memancarkan update:modelValue saat diklik', async () => {
    const wrapper = mount(CategoryFilter, {
      props: {
        modelValue: 'all',
        options: [
          { value: 'all', label: 'Semua', count: 6 },
          { value: 'web-app', label: 'Web App', count: 3 },
          ['ui-ux', 'UI/UX', 1],
        ],
      },
    })

    const tabs = wrapper.findAll('[role="tab"]')
    expect(tabs).toHaveLength(3)
    expect(tabs[0].classes()).toContain('on')
    expect(tabs[0].attributes('aria-selected')).toBe('true')
    expect(tabs[1].text()).toBe('Web App3')
    expect(tabs[2].text()).toBe('UI/UX1')

    await tabs[1].trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([['web-app']])
  })
})
