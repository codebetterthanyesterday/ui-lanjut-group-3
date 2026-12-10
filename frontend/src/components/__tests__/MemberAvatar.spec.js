// Avatar anggota: foto dari Media, atau avatar inisial sebagai placeholder (E10-02).
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import MemberAvatar from '../MemberAvatar.vue'

const member = { slug: 'fathin', name: 'Fathin Abrar', tone: 'lime' }
const photo = { url: '/storage/media/fathin.jpg', alt: 'Potret Fathin' }

describe('MemberAvatar', () => {
  it('tanpa foto: avatar inisial (svg) seperti sebelumnya, class pemakai tetap terpasang', () => {
    const wrapper = mount(MemberAvatar, { props: { member }, attrs: { class: 'mav' } })
    expect(wrapper.element.tagName.toLowerCase()).toBe('svg')
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['av', 'mav']))
    expect(wrapper.attributes('aria-label')).toBe('Fathin Abrar')
    expect(wrapper.text()).toContain('F')
  })

  it('dengan foto: <img> lazy dengan alt foto, wrapper .av menerima class pemakai', () => {
    const wrapper = mount(MemberAvatar, {
      props: { member: { ...member, photo } },
      attrs: { class: 'mav' },
    })
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['av', 'av-photo', 'mav']))
    const img = wrapper.find('img')
    expect(img.attributes()).toMatchObject({
      src: photo.url,
      alt: 'Potret Fathin',
      loading: 'lazy',
    })
  })

  it('alt foto kosong memakai nama; round ikut ke wrapper', () => {
    const wrapper = mount(MemberAvatar, {
      props: { member: { ...member, photo: { url: photo.url, alt: '' } }, round: true },
    })
    expect(wrapper.find('img').attributes('alt')).toBe('Fathin Abrar')
    expect(wrapper.classes()).toContain('round')
  })

  it('foto gagal dimuat: kembali ke avatar inisial', async () => {
    const wrapper = mount(MemberAvatar, { props: { member: { ...member, photo } } })
    // Selama memuat, inisial sudah ada di belakang (tanpa lompatan layout).
    expect(wrapper.find('.ph svg').exists()).toBe(true)
    await wrapper.find('img').trigger('error')
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.find('.ph svg').attributes('aria-label')).toBe('Fathin Abrar')
  })

  it('foto termuat: inisial disingkirkan', async () => {
    const wrapper = mount(MemberAvatar, { props: { member: { ...member, photo } } })
    await wrapper.find('img').trigger('load')
    expect(wrapper.find('.ph').exists()).toBe(false)
  })
})
