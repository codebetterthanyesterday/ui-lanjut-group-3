import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import JourneyLine from '../JourneyLine.vue'

const items = [2023, 2024, 2025].map((year) => ({ year, title: `Tahun ${year}`, text: 'Cerita' }))
const active = (wrapper) => wrapper.find('.yr-i.on b').text()

describe('JourneyLine', () => {
  it('tombol sebelumnya dan berikutnya berhenti di ujung garis', async () => {
    const wrapper = mount(JourneyLine, { props: { items } })
    const [prev, next] = wrapper.findAll('.ctl button')
    expect(active(wrapper)).toBe('2023')
    expect(prev.attributes('aria-disabled')).toBe('true')

    await next.trigger('click')
    await next.trigger('click')
    expect(active(wrapper)).toBe('2025')
    expect(next.attributes('aria-disabled')).toBe('true')
    expect(prev.attributes('aria-disabled')).toBeUndefined()
  })

  it('klik tahun dan tombol panah memilih peristiwa', async () => {
    const wrapper = mount(JourneyLine, { props: { items } })
    await wrapper.findAll('.yr-i')[1].trigger('click')
    expect(active(wrapper)).toBe('2024')
    await wrapper.find('ol').trigger('keydown', { key: 'ArrowRight' })
    expect(active(wrapper)).toBe('2025')
  })
})
