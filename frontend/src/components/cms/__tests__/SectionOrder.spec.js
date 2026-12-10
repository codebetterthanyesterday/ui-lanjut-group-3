import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import SectionOrder from '../SectionOrder.vue'

const IDS = ['members', 'stack', 'featured']
const SECTIONS = {
  members: { label: 'Pita anggota' },
  stack: { label: 'Teknologi' },
  featured: { label: 'Karya pilihan' },
}

function mountOrder(modelValue = { order: IDS, hidden: [] }) {
  const wrapper = mount(SectionOrder, {
    props: {
      ids: IDS,
      sections: SECTIONS,
      modelValue,
      'onUpdate:modelValue': (next) => wrapper.setProps({ modelValue: next }),
    },
  })
  return wrapper
}

const names = (wrapper) => wrapper.findAll('.row .name').map((el) => el.text())
const last = (wrapper) => wrapper.emitted('update:modelValue').at(-1)[0]

describe('SectionOrder', () => {
  it('tombol naik/turun mengubah urutan', async () => {
    const wrapper = mountOrder()
    await wrapper.find('button[aria-label="Turunkan Pita anggota"]').trigger('click')
    expect(last(wrapper)).toEqual({ order: ['stack', 'members', 'featured'], hidden: [] })
    expect(names(wrapper)).toEqual(['Teknologi', 'Pita anggota', 'Karya pilihan'])
    expect(
      wrapper.find('button[aria-label="Naikkan Teknologi"]').attributes('disabled'),
    ).toBeDefined()
  })

  it('saklar Tampil menyembunyikan lalu menampilkan lagi', async () => {
    const wrapper = mountOrder()
    const toggle = () => wrapper.findAll('.row')[1].find('input[type="checkbox"]')
    await toggle().setValue(false)
    expect(last(wrapper).hidden).toEqual(['stack'])
    expect(wrapper.findAll('.row')[1].text()).toContain('Disembunyikan')
    await toggle().setValue(true)
    expect(last(wrapper).hidden).toEqual([])
  })

  it('seret-lepas memindahkan seksi', async () => {
    const wrapper = mountOrder()
    const rows = wrapper.findAll('.row')
    await rows[2].trigger('dragstart', { dataTransfer: { setData() {} } })
    await rows[0].trigger('dragover')
    await rows[0].trigger('drop')
    expect(last(wrapper).order).toEqual(['featured', 'members', 'stack'])
  })

  it('Kembalikan susunan bawaan hanya muncul bila berbeda', async () => {
    const wrapper = mountOrder({ order: ['featured', 'members', 'stack'], hidden: ['stack'] })
    await wrapper.find('.reset').trigger('click')
    expect(last(wrapper)).toEqual({ order: IDS, hidden: [] })
    expect(wrapper.find('.reset').exists()).toBe(false)
  })
})
