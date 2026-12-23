import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import StepStairs from '../StepStairs.vue'

const items = ['Dengar', 'Rancang', 'Bangun', 'Rawat', 'Ulang'].map((title, i) => ({
  title,
  text: i === 1 ? '' : `Penjelasan ${title}`,
}))
const open = (wrapper) =>
  wrapper.findAll('button[data-step]').findIndex((b) => b.attributes('aria-expanded') === 'true')

describe('StepStairs', () => {
  it('membuka satu tahap saja dan bola menunjukkan nomornya', async () => {
    const wrapper = mount(StepStairs, { props: { items } })
    expect(open(wrapper)).toBe(0)

    await wrapper.findAll('.step')[2].trigger('click')
    expect(open(wrapper)).toBe(2)
    expect(wrapper.findAll('.step.on')).toHaveLength(1)
    expect(wrapper.findAll('.step.done')).toHaveLength(2)
    expect(wrapper.find('.steps').attributes('style')).toContain('--a: 2')
  })

  it('panah, Home, dan End memindahkan tahap beserta fokusnya', async () => {
    const wrapper = mount(StepStairs, { props: { items }, attachTo: document.body })
    const list = wrapper.find('ol')

    await list.trigger('keydown', { key: 'ArrowRight' })
    expect(open(wrapper)).toBe(1)
    await list.trigger('keydown', { key: 'End' })
    await list.trigger('keydown', { key: 'ArrowRight' })
    expect(open(wrapper)).toBe(4)
    expect(document.activeElement.textContent).toContain('Ulang')
    await list.trigger('keydown', { key: 'Home' })
    await list.trigger('keydown', { key: 'ArrowLeft' })
    expect(open(wrapper)).toBe(0)
    wrapper.unmount()
  })

  it('tahap tanpa teks tidak punya penjelasan', () => {
    const wrapper = mount(StepStairs, { props: { items } })
    expect(wrapper.findAll('.step')[1].find('.more').exists()).toBe(false)
  })
})
