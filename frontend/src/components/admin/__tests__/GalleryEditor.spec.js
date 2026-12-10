// Editor galeri proyek di tab Galeri (E10-03).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { setAuthToken } from '@/composables/useApi'
import GalleryEditor from '../project-editor/GalleryEditor.vue'

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const item = (id, caption = '') => ({
  media_id: id,
  url: `/m/${id}.jpg`,
  alt: `Gambar ${id}`,
  caption,
})

let fetchMock
beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  setAuthToken('token-admin')
})
afterEach(() => {
  setAuthToken(null)
  vi.unstubAllGlobals()
})

function mountEditor(value = [], errors = {}) {
  const wrapper = mount(GalleryEditor, {
    props: {
      modelValue: value,
      errorFor: (key) => errors[key] ?? '',
      'onUpdate:modelValue': (next) => wrapper.setProps({ modelValue: next }),
    },
  })
  return wrapper
}

const model = (wrapper) => wrapper.props('modelValue')

describe('GalleryEditor', () => {
  it('kosong: pesan bahwa galeri kosong tidak ditampilkan, dan penghitung 0 / 20', () => {
    const wrapper = mountEditor()
    expect(wrapper.text()).toContain('Belum ada gambar')
    expect(wrapper.find('.count').text()).toBe('0 / 20')
  })

  it('keterangan, naik/turun, dan hapus dari galeri', async () => {
    const wrapper = mountEditor([item(1), item(2), item(3)])
    await wrapper.findAll('.caption input')[1].setValue('Dasbor panitia')
    expect(model(wrapper)[1].caption).toBe('Dasbor panitia')

    expect(
      wrapper.find('[aria-label="Pindahkan gambar 1 ke atas"]').attributes('disabled'),
    ).toBeDefined()
    await wrapper.find('[aria-label="Pindahkan gambar 1 ke bawah"]').trigger('click')
    expect(model(wrapper).map((i) => i.media_id)).toEqual([2, 1, 3])
    await wrapper.find('[aria-label="Pindahkan gambar 3 ke atas"]').trigger('click')
    expect(model(wrapper).map((i) => i.media_id)).toEqual([2, 3, 1])

    await wrapper.find('[aria-label="Hapus gambar 2 dari galeri"]').trigger('click')
    expect(model(wrapper).map((i) => i.media_id)).toEqual([2, 1])
    expect(wrapper.find('[aria-live="polite"]').text()).toContain('Berkas tetap ada di Media')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('unggah lewat ImageUploader langsung masuk galeri, uploader kosong lagi', async () => {
    fetchMock.mockResolvedValue(
      json({ data: { id: 9, url: '/m/9.jpg', alt_text: 'Layar baru' } }, 201),
    )
    const wrapper = mountEditor([item(1)])
    await wrapper.find('.uploader input[type="text"]').setValue('Layar baru')
    const png = new File(['png'], 'baru.png', { type: 'image/png' })
    await wrapper.find('.dropzone').trigger('drop', { dataTransfer: { files: [png] } })
    await flushPromises()

    expect(model(wrapper).at(-1)).toEqual({
      media_id: 9,
      url: '/m/9.jpg',
      alt: 'Layar baru',
      caption: '',
    })
    expect(wrapper.find('.uploader .drop-trigger').exists()).toBe(true)
  })

  it('pilih dari pustaka Media: yang sudah ada di galeri tidak ditawarkan', async () => {
    fetchMock.mockResolvedValue(
      json({
        data: [
          { id: 1, url: '/m/1.jpg', alt_text: 'Sudah ada', original_name: '1.jpg' },
          { id: 5, url: '/m/5.jpg', alt_text: '', original_name: 'lima.jpg' },
        ],
      }),
    )
    const wrapper = mountEditor([item(1)])
    await wrapper.find('.pick').trigger('click')
    await flushPromises()
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/admin\/media$/)
    const options = wrapper.findAll('.library button')
    expect(options).toHaveLength(1)
    expect(options[0].attributes('aria-label')).toBe('Tambahkan lima.jpg ke galeri')
    await options[0].trigger('click')
    expect(model(wrapper).map((i) => i.media_id)).toEqual([1, 5])
    expect(wrapper.text()).toContain('Semua gambar di Media sudah ada di galeri')
  })

  it('batas 20: tambah disembunyikan dan ada pesan', () => {
    const wrapper = mountEditor(Array.from({ length: 20 }, (_, i) => item(i + 1)))
    expect(wrapper.find('.count').text()).toBe('20 / 20')
    expect(wrapper.find('.uploader').exists()).toBe(false)
    expect(wrapper.find('.limit').text()).toContain('batas maksimal')
  })

  it('galat server tampil per gambar dan untuk galeri', () => {
    const wrapper = mountEditor([item(1)], {
      gallery: 'Galeri melebihi batas (maksimal 20).',
      'gallery.0.caption': 'Keterangan gambar melebihi batas (maksimal 160).',
    })
    expect(wrapper.text()).toContain('Galeri melebihi batas')
    expect(wrapper.find('.item .err').text()).toContain('Keterangan gambar melebihi batas')
    expect(wrapper.find('.caption input').attributes('aria-invalid')).toBe('true')
  })
})
