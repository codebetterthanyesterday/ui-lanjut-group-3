import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import FilterBar from '../FilterBar.vue'

const FIELDS = [
  {
    key: 'status',
    label: 'Status',
    options: [
      { value: '', label: 'Semua status' },
      { value: 'published', label: 'Terbit' },
      { value: 'draft', label: 'Draf' },
    ],
  },
  {
    key: 'sort',
    label: 'Urutkan',
    defaultValue: 'featured',
    options: [
      { value: 'featured', label: 'Unggulan dulu' },
      { value: 'newest', label: 'Terbaru' },
    ],
  },
]

describe('FilterBar', () => {
  it('memperbarui modelValue saat input pencarian dan select berubah', async () => {
    const wrapper = mount(FilterBar, {
      props: {
        modelValue: { search: '', status: '', sort: 'featured' },
        fields: FIELDS,
        searchPlaceholder: 'Cari proyek...',
      },
    })

    const toggle = wrapper.find('button[aria-label="Filter"]')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')

    await wrapper.find('input[type="search"]').setValue('Gatra')
    expect(wrapper.emitted('update:modelValue')[0]).toEqual([
      { search: 'Gatra', status: '', sort: 'featured' },
    ])

    await wrapper.findAll('select')[0].setValue('draft')
    expect(wrapper.emitted('update:modelValue')[1]).toEqual([
      { search: '', status: 'draft', sort: 'featured' },
    ])
  })

  it('tombol Reset muncul saat filter aktif dan mengembalikan nilai bawaan', async () => {
    const wrapper = mount(FilterBar, {
      props: {
        modelValue: { search: 'kopi', status: 'draft', sort: 'newest' },
        fields: FIELDS,
      },
    })

    const resetBtn = wrapper.findAll('button').find((b) => b.text().includes('Reset'))
    expect(resetBtn).toBeDefined()

    await resetBtn.trigger('click')
    expect(wrapper.emitted('update:modelValue')[0]).toEqual([
      { search: '', status: '', sort: 'featured' },
    ])
    expect(wrapper.emitted('reset')).toHaveLength(1)
  })
})
