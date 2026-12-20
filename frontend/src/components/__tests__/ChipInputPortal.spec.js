import { it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import ChipInput from '../ChipInput.vue'

it('anggota dapat mengubah nama dan urutan tanpa kehilangan level skill', async () => {
  const a = { name: 'Vue', level: 90 },
    b = { name: 'PHP', level: 80 }
  const wrapper = mount(ChipInput, { props: { editable: true, modelValue: [a, b] } })
  await wrapper.get('[aria-label="Turunkan Vue"]').trigger('click')
  expect(wrapper.emitted('update:modelValue')[0][0]).toEqual([b, a])
  await wrapper.get('[aria-label="Nama skill 1"]').setValue('Vue 3')
  expect(wrapper.emitted('update:modelValue')[1][0]).toEqual([{ name: 'Vue 3', level: 90 }, b])
})
