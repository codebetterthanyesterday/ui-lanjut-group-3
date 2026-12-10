// Avatar akun admin (E10-08).
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import AdminAvatar from '../AdminAvatar.vue'

describe('AdminAvatar', () => {
  it('tanpa foto: inisial 1-2 huruf nama, dekoratif', () => {
    const wrapper = mount(AdminAvatar, { props: { user: { name: 'Admin Portofolio' } } })
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.find('.initials').attributes('data-initials')).toBe('AP')
    expect(wrapper.attributes('aria-hidden')).toBe('true')
    expect(
      mount(AdminAvatar, { props: { user: { name: 'Fathin' } } })
        .find('.initials')
        .attributes('data-initials'),
    ).toBe('F')
    expect(mount(AdminAvatar).find('.initials').attributes('data-initials')).toBe('A')
  })

  it('dengan foto: gambar bulat seukuran size; gagal dimuat -> inisial', async () => {
    const wrapper = mount(AdminAvatar, {
      props: { user: { name: 'Fathin', avatar: { url: '/m/a.jpg', alt: 'Fathin' } }, size: 72 },
    })
    expect(wrapper.attributes('style')).toContain('--size: 72px')
    expect(wrapper.find('img').attributes('src')).toBe('/m/a.jpg')
    await wrapper.find('img').trigger('error')
    expect(wrapper.find('.initials').attributes('data-initials')).toBe('F')
  })
})
