import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import AppButton from '../AppButton.vue'

const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/', name: 'home', component: { template: '<div />' } }],
})

describe('AppButton', () => {
  it('default: <button type="button"> varian primary dengan isi slot', () => {
    const wrapper = mount(AppButton, { slots: { default: 'Simpan' } })
    const btn = wrapper.find('button')

    expect(btn.attributes('type')).toBe('button')
    expect(btn.classes()).toEqual(expect.arrayContaining(['btn', 'primary']))
    expect(btn.text()).toBe('Simpan')
  })

  it('variant, size, dan block menjadi class', () => {
    const wrapper = mount(AppButton, { props: { variant: 'ghost', size: 'sm', block: true } })
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['ghost', 'sm', 'block']))
  })

  it('loading: spinner menggantikan ikon, label tetap, klik diabaikan', () => {
    const wrapper = mount(AppButton, {
      props: { loading: true, iconRight: 'arrowR' },
      slots: { default: 'Kirim' },
    })

    expect(wrapper.find('.spin').exists()).toBe(true)
    expect(wrapper.find('button').attributes('aria-disabled')).toBe('true')
    expect(wrapper.find('.lbl').text()).toBe('Kirim')
    expect(wrapper.find('button').attributes('aria-busy')).toBe('true')
    expect(wrapper.find('.arr').exists()).toBe(false)
  })

  it('meneruskan event click dan tidak terpicu saat disabled', async () => {
    const wrapper = mount(AppButton, { props: { disabled: true } })
    await wrapper.trigger('click')
    expect(wrapper.emitted('click')).toBeUndefined()

    await wrapper.setProps({ disabled: false })
    await wrapper.trigger('click')
    expect(wrapper.emitted('click')).toHaveLength(1)
  })

  it('prop to merender RouterLink, prop href merender <a>', async () => {
    const link = mount(AppButton, {
      props: { to: { name: 'home' } },
      slots: { default: 'Beranda' },
      global: { plugins: [router] },
    })
    await router.isReady()
    expect(link.find('a').attributes('href')).toBe('/')

    const ext = mount(AppButton, { props: { href: 'https://github.com' } })
    expect(ext.find('a').attributes('href')).toBe('https://github.com')
  })
})
