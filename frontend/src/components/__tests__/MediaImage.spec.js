// Gambar Media dengan placeholder (E10-01).
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import MediaImage from '../MediaImage.vue'

describe('MediaImage', () => {
  it('src kosong: placeholder bawaan bernada tone, tanpa <img>', () => {
    const wrapper = mount(MediaImage, { props: { src: '', alt: 'Foto tim', tone: 'sage' } })
    expect(wrapper.find('img').exists()).toBe(false)
    const ph = wrapper.find('.ph')
    expect(ph.attributes('role')).toBe('img')
    expect(ph.attributes('aria-label')).toBe('Foto tim')
    expect(wrapper.find('.ph-default').exists()).toBe(true)
    expect(wrapper.classes()).toContain('sage')
  })

  it('tone tak dikenal jatuh ke blue', () => {
    const wrapper = mount(MediaImage, { props: { tone: 'ungu' } })
    expect(wrapper.classes()).toContain('blue')
  })

  it('memuat gambar lazy + async; placeholder tersembunyi sampai termuat lalu hilang', async () => {
    const wrapper = mount(MediaImage, { props: { src: '/storage/a.jpg', alt: 'Sampul' } })
    const img = wrapper.find('img')
    expect(img.attributes()).toMatchObject({
      src: '/storage/a.jpg',
      alt: 'Sampul',
      loading: 'lazy',
      decoding: 'async',
    })
    // Selama memuat, placeholder tetap di tempat (tanpa lompatan layout) tapi disembunyikan dari AT.
    expect(wrapper.find('.ph').attributes('aria-hidden')).toBe('true')
    expect(wrapper.classes()).not.toContain('ready')

    await img.trigger('load')
    expect(wrapper.classes()).toContain('ready')
    expect(wrapper.find('.ph').exists()).toBe(false)
  })

  it('gagal dimuat: kembali ke placeholder, dan src baru dicoba lagi', async () => {
    const wrapper = mount(MediaImage, { props: { src: '/hilang.jpg', alt: 'Sampul' } })
    await wrapper.find('img').trigger('error')
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.find('.ph').attributes('role')).toBe('img')

    await wrapper.setProps({ src: '/ada.jpg' })
    expect(wrapper.find('img').attributes('src')).toBe('/ada.jpg')
  })

  it('slot placeholder dipakai untuk ilustrasi khusus', () => {
    const wrapper = mount(MediaImage, {
      props: { src: null },
      slots: { placeholder: '<svg class="ilustrasi" />' },
    })
    expect(wrapper.find('.ilustrasi').exists()).toBe(true)
    expect(wrapper.find('.ph-default').exists()).toBe(false)
  })

  it('ratio menetapkan aspect-ratio; tanpa ratio mengisi wadah induk', () => {
    const fixed = mount(MediaImage, { props: { ratio: '4 / 3' } })
    expect(fixed.attributes('style')).toContain('aspect-ratio: 4 / 3')
    expect(fixed.classes()).not.toContain('fill')
    expect(mount(MediaImage).classes()).toContain('fill')
  })

  it('eager untuk gambar di atas lipatan, fit contain bila diminta', () => {
    const wrapper = mount(MediaImage, { props: { src: '/a.jpg', eager: true, fit: 'contain' } })
    expect(wrapper.find('img').attributes('loading')).toBe('eager')
    expect(wrapper.find('img').attributes('style')).toContain('object-fit: contain')
  })
})
