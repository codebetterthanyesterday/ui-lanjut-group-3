import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick, ref } from 'vue'
import CmsField from '../CmsField.vue'
import { list, number, select, tags, text, textarea } from '@/content/fields'

function mountField({ field, value, defaultValue, errors = {}, path = 'hero.title' }) {
  const model = ref(value)
  const wrapper = mount(CmsField, {
    props: {
      field,
      path,
      defaultValue,
      errors,
      modelValue: model.value,
      'onUpdate:modelValue': async (next) => {
        model.value = next
        await wrapper.setProps({ modelValue: next })
      },
    },
    attachTo: document.body,
  })
  return { wrapper, model }
}

describe('CmsField', () => {
  it('memilih komponen dari jenis isian dan menautkan label ke input', () => {
    const cases = [
      [text('Judul', 40), 'input[type="text"]', 'x'],
      [textarea('Pembuka', 400), 'textarea', 'x'],
      [number('Tahun', 1990, 2100), 'input[type="number"]', 2024],
      [select('Warna', [{ value: 'blue', label: 'Biru' }]), 'select', 'blue'],
    ]
    for (const [field, selector, value] of cases) {
      const { wrapper } = mountField({ field, value, defaultValue: value })
      const control = wrapper.find(selector)
      expect(control.exists()).toBe(true)
      expect(wrapper.find(`label[for="${control.attributes('id')}"]`).text()).toContain(field.label)
      wrapper.unmount()
    }
  })

  it('menampilkan penghitung karakter dan menandai bila melebihi batas', async () => {
    const { wrapper } = mountField({ field: text('Judul', 5), value: 'Halo', defaultValue: 'Halo' })
    expect(wrapper.find('.count').text()).toBe('4 / 5')
    await wrapper.find('input').setValue('Halo dunia')
    expect(wrapper.find('.count').text()).toBe('10 / 5')
    expect(wrapper.find('.count').classes()).toContain('over')
  })

  it('tombol Kembalikan ke bawaan muncul setelah diubah dan memulihkan nilai', async () => {
    const { wrapper, model } = mountField({
      field: text('Judul', 40),
      value: 'Kami',
      defaultValue: 'Kami',
    })
    expect(wrapper.find('.reset').exists()).toBe(false)
    await wrapper.find('input').setValue('Tim kami')
    await wrapper.find('.reset').trigger('click')
    await nextTick()
    expect(model.value).toBe('Kami')
    expect(wrapper.find('.reset').exists()).toBe(false)
  })

  it('isian di dalam item daftar tidak punya tombol kembalikan', async () => {
    const { wrapper } = mountField({
      field: text('Judul', 40),
      value: 'a',
      defaultValue: undefined,
    })
    await wrapper.find('input').setValue('b')
    expect(wrapper.find('.reset').exists()).toBe(false)
  })

  it('menampilkan galat 422 di bawah isian, termasuk galat item tag', () => {
    const { wrapper } = mountField({
      field: text('Judul', 40),
      value: '',
      errors: { 'hero.title': 'Judul terlalu panjang.' },
    })
    expect(wrapper.text()).toContain('Judul terlalu panjang.')
    expect(wrapper.find('input').attributes('aria-invalid')).toBe('true')

    const tagField = mountField({
      field: tags('Kota', 8, 40),
      value: ['Bandung'],
      path: 'hero.cities',
      errors: { 'hero.cities.0': 'Kota terlalu panjang.' },
    })
    expect(tagField.wrapper.text()).toContain('Kota terlalu panjang.')
  })

  it('daftar merender isian item secara rekursif dengan jalur galat per item', () => {
    const { wrapper } = mountField({
      field: list('Layanan', 6, { title: text('Nama layanan', 60) }),
      value: [{ title: 'Desain' }, { title: 'Kode' }],
      path: 'services.items',
      errors: { 'services.items.1.title': 'Nama layanan wajib diisi.' },
    })
    const inner = wrapper.findAll('.cms-field .cms-field')
    expect(inner.map((field) => field.attributes('data-path'))).toEqual([
      'services.items.0.title',
      'services.items.1.title',
    ])
    expect(inner[1].text()).toContain('Nama layanan wajib diisi.')
    expect(inner[0].text()).not.toContain('Nama layanan wajib diisi.')
  })
})
