import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import FormField from '../FormField.vue'

describe('FormField', () => {
  it('merender label, hint, dan meneruskan id ke slot', () => {
    const wrapper = mount(FormField, {
      props: {
        label: 'Judul proyek',
        hint: 'Maksimal 80 karakter',
        required: true,
      },
      slots: {
        default: `<template #default="{ id, invalid, describedBy }">
          <input :id="id" class="inp" :aria-invalid="invalid" :aria-describedby="describedBy" />
        </template>`,
      },
    })

    const label = wrapper.find('label')
    const input = wrapper.find('input')
    expect(label.text()).toContain('Judul proyek')
    expect(label.text()).toContain('*')
    expect(wrapper.find('.opt').text()).toBe('Maksimal 80 karakter')
    expect(input.attributes('id')).toBe(label.attributes('for'))
    expect(input.attributes('aria-invalid')).toBe('false')
  })

  it('menampilkan pesan error per kolom dan menandai invalid', () => {
    const wrapper = mount(FormField, {
      props: {
        label: 'Email',
        forId: 'email-input',
        error: 'Email wajib diisi.',
      },
      slots: {
        default: `<template #default="{ id, invalid, describedBy }">
          <input :id="id" class="inp" :aria-invalid="invalid" :aria-describedby="describedBy" />
        </template>`,
      },
    })

    expect(wrapper.find('.field').classes()).toContain('bad')
    expect(wrapper.find('#email-input').attributes('aria-invalid')).toBe('true')
    expect(wrapper.find('#email-input').attributes('aria-describedby')).toBe('email-input-error')
    expect(wrapper.find('#email-input-error').text()).toBe('Email wajib diisi.')
  })
})
