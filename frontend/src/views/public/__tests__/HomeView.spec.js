import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import HomeView from '../HomeView.vue'

describe('HomeView', () => {
  it('menampilkan judul portofolio', () => {
    const wrapper = mount(HomeView)
    expect(wrapper.find('h1').text()).toBe('Portofolio Kelompok 3')
  })
})
