// Lightbox galeri proyek (E10-03).
import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import GalleryLightbox from '../GalleryLightbox.vue'
import ProjectGallery from '../public/ProjectGallery.vue'

const items = [
  { id: 1, url: '/a.jpg', alt: 'Layar A', caption: 'Halaman masuk' },
  { id: 2, url: '/b.jpg', alt: 'Layar B', caption: null },
  { id: 3, url: '/c.jpg', alt: 'Layar C', caption: 'Dasbor' },
]

const key = (k, opts = {}) =>
  window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...opts }))
const dialog = () => document.querySelector('[role="dialog"]')

afterEach(() => {
  document.body.innerHTML = ''
  document.documentElement.style.overflow = ''
})

describe('GalleryLightbox', () => {
  async function mountBox(index = 0) {
    const wrapper = mount(GalleryLightbox, {
      props: {
        items,
        index,
        label: 'Galeri',
        'onUpdate:index': (i) => wrapper.setProps({ index: i }),
      },
      attachTo: document.body,
    })
    await flushPromises()
    return wrapper
  }

  it('dialog modal dengan gambar, keterangan, penghitung, dan fokus di tombol Tutup', async () => {
    await mountBox(0)
    expect(dialog().getAttribute('aria-modal')).toBe('true')
    expect(dialog().getAttribute('aria-label')).toBe('Galeri')
    expect(dialog().querySelector('img').getAttribute('src')).toBe('/a.jpg')
    expect(dialog().querySelector('img').getAttribute('loading')).toBe('eager')
    expect(dialog().querySelector('figcaption').textContent).toBe('Halaman masuk')
    expect(dialog().querySelector('.counter').textContent).toBe('1 / 3')
    expect(document.activeElement.getAttribute('aria-label')).toBe('Tutup galeri')
    expect(document.documentElement.style.overflow).toBe('hidden')
  })

  it('panah kanan/kiri dan tombol berpindah gambar, melingkar di ujung', async () => {
    const wrapper = await mountBox(0)
    key('ArrowRight')
    await flushPromises()
    expect(dialog().querySelector('.counter').textContent).toBe('2 / 3')
    expect(dialog().querySelector('figcaption')).toBeNull()

    key('ArrowLeft')
    await flushPromises()
    key('ArrowLeft')
    await flushPromises()
    expect(wrapper.props('index')).toBe(2)

    dialog().querySelector('[aria-label="Gambar berikutnya"]').click()
    await flushPromises()
    expect(wrapper.props('index')).toBe(0)
  })

  it('Esc, tombol Tutup, dan klik latar menutup; scroll dipulihkan saat dilepas', async () => {
    const wrapper = await mountBox(1)
    key('Escape')
    dialog().querySelector('[aria-label="Tutup galeri"]').click()
    dialog().dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(wrapper.emitted('close')).toHaveLength(3)
    wrapper.unmount()
    expect(document.documentElement.style.overflow).toBe('')
  })

  it('Tab terkunci di dalam dialog', async () => {
    await mountBox(0)
    const buttons = [...dialog().querySelectorAll('button')]
    buttons.at(-1).focus()
    key('Tab')
    expect(document.activeElement).toBe(buttons[0])
    key('Tab', { shiftKey: true })
    expect(document.activeElement).toBe(buttons.at(-1))
  })

  it('geser di HP berpindah gambar', async () => {
    const wrapper = await mountBox(0)
    const touch = (type, x) => {
      const event = new Event(type, { bubbles: true })
      event[type === 'touchstart' ? 'touches' : 'changedTouches'] = [{ clientX: x }]
      dialog().dispatchEvent(event)
    }
    touch('touchstart', 300)
    touch('touchend', 120)
    await flushPromises()
    expect(wrapper.props('index')).toBe(1)
  })

  it('gambar gagal dimuat menampilkan placeholder', async () => {
    await mountBox(0)
    dialog().querySelector('img').dispatchEvent(new Event('error'))
    await flushPromises()
    expect(dialog().querySelector('img')).toBeNull()
    expect(dialog().querySelector('.ph')).not.toBeNull()
  })
})

describe('ProjectGallery', () => {
  it('grid dengan keterangan; klik membuka lightbox, tutup mengembalikan fokus', async () => {
    const wrapper = mount(ProjectGallery, {
      props: { items, title: 'Galeri', tone: 'sage' },
      attachTo: document.body,
    })
    expect(wrapper.find('h2').text()).toBe('Galeri')
    expect(wrapper.findAll('li')).toHaveLength(3)
    expect(wrapper.findAll('figcaption').map((c) => c.text())).toEqual(['Halaman masuk', 'Dasbor'])
    const thumbs = wrapper.findAll('button.thumb')
    expect(thumbs[0].attributes('aria-label')).toBe('Perbesar gambar 1 dari 3: Halaman masuk')
    expect(wrapper.find('img').attributes('loading')).toBe('lazy')

    await thumbs[2].trigger('click')
    await flushPromises()
    expect(dialog().querySelector('.counter').textContent).toBe('3 / 3')

    key('Escape')
    await flushPromises()
    expect(dialog()).toBeNull()
    expect(document.activeElement).toBe(thumbs[2].element)
  })
})
