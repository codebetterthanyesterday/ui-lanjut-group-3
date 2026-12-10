// Hero Beranda dengan gambar opsional (E10-05).
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { getDefaults } from '@/content'
import { clone } from '@/content/diff'
import HomeHero from '../home/HomeHero.vue'

const hero = (image) => ({ ...clone(getDefaults('home').hero), image })
const mountHero = (image) =>
  mount(HomeHero, {
    props: { hero: hero(image) },
    global: { stubs: { AppButton: { template: '<a><slot /></a>' } } },
  })

describe('HomeHero: gambar opsional', () => {
  it('tanpa gambar: hero tetap seperti semula (tidak ada figure/img)', () => {
    const wrapper = mountHero({ url: '', alt: '' })
    expect(wrapper.find('.hero-media').exists()).toBe(false)
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.find('h1').text()).toContain('produk digital')
  })

  it('dengan gambar: dimuat eager + fetchpriority high, alt dari CMS, bisa diklik-untuk-ubah', () => {
    const wrapper = mountHero({ url: '/storage/media/hero.jpg', alt: 'Tim berdiskusi' })
    const figure = wrapper.find('.hero-media')
    expect(figure.attributes('data-cms-field')).toBe('home:hero.image')
    expect(figure.find('img').attributes()).toMatchObject({
      src: '/storage/media/hero.jpg',
      alt: 'Tim berdiskusi',
      loading: 'eager',
      fetchpriority: 'high',
      decoding: 'async',
    })
  })

  it('gagal dimuat: gambar disembunyikan, kembali ke hero tanpa gambar', async () => {
    const wrapper = mountHero({ url: '/hilang.jpg', alt: '' })
    await wrapper.find('img').trigger('error')
    expect(wrapper.find('.hero-media').exists()).toBe(false)

    // URL baru dari CMS dicoba lagi.
    await wrapper.setProps({ hero: hero({ url: '/ada.jpg', alt: '' }) })
    expect(wrapper.find('.hero-media img').attributes('src')).toBe('/ada.jpg')
  })

  it('URL yang tidak aman tidak dirender', () => {
    expect(mountHero({ url: 'javascript:alert(1)', alt: '' }).find('.hero-media').exists()).toBe(
      false,
    )
    expect(
      mountHero({ url: '//situs-lain.test/a.jpg', alt: '' }).find('.hero-media').exists(),
    ).toBe(false)
  })
})
