import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ImageUploader from '../ImageUploader.vue'
import { setAuthToken } from '@/composables/useApi'

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const button = (wrapper, text) => wrapper.findAll('button').find((b) => b.text() === text)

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

describe('ImageUploader', () => {
  it('menolak unggahan bila alt text masih kosong', async () => {
    const wrapper = mount(ImageUploader)
    const file = new File(['abc'], 'cover.png', { type: 'image/png' })

    const dropzone = wrapper.find('.dropzone')
    await dropzone.trigger('drop', {
      dataTransfer: { files: [file] },
    })

    expect(wrapper.find('[role="alert"]').text()).toContain('Teks alternatif')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('menolak format selain jpg/png/webp dan ukuran di atas 25 MB', async () => {
    const wrapper = mount(ImageUploader)
    await wrapper.find('input[type="text"]').setValue('Sampul')

    const pdf = new File(['abc'], 'dok.pdf', { type: 'application/pdf' })
    await wrapper.find('.dropzone').trigger('drop', { dataTransfer: { files: [pdf] } })
    expect(wrapper.find('[role="alert"]').text()).toContain('JPG, PNG, atau WebP')

    const bigFile = new File(['x'], 'besar.jpg', { type: 'image/jpeg' })
    Object.defineProperty(bigFile, 'size', { value: 25 * 1024 * 1024 + 1 })
    await wrapper.find('.dropzone').trigger('drop', { dataTransfer: { files: [bigFile] } })
    expect(wrapper.find('[role="alert"]').text()).toContain('25 MB')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('mengunggah gambar valid dengan alt text dan memperbarui v-model', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(201, {
        data: { id: 9, url: '/storage/media/cover.png', alt_text: 'Tampilan dashboard' },
      }),
    )

    const wrapper = mount(ImageUploader)
    await wrapper.find('input[type="text"]').setValue('Tampilan dashboard')

    const png = new File(['pngdata'], 'cover.png', { type: 'image/png' })
    await wrapper.find('.dropzone').trigger('drop', { dataTransfer: { files: [png] } })
    await flushPromises()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/admin\/media$/)
    expect(fetchMock.mock.calls[0][1].method).toBe('POST')
    expect(wrapper.emitted('update:modelValue')[0][0]).toEqual({
      id: 9,
      url: '/storage/media/cover.png',
      alt_text: 'Tampilan dashboard',
    })
  })

  it('memilih dari Media memasang gambar yang sudah ada tanpa mengunggah', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, {
        data: [{ id: 4, url: '/m/4.png', original_name: 'logo.png', alt_text: 'Logo' }],
      }),
    )
    const wrapper = mount(ImageUploader, { global: { stubs: { Teleport: true } } })
    expect(fetchMock).not.toHaveBeenCalled()
    await button(wrapper, 'Pilih dari Media').trigger('click')
    await flushPromises()
    expect(fetchMock.mock.calls[0][0]).toContain('type=image')
    await wrapper.find('[aria-label="Pilih Logo"]').trigger('click')
    expect(wrapper.emitted('update:modelValue')[0][0]).toEqual({
      id: 4,
      url: '/m/4.png',
      alt_text: 'Logo',
    })
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
  })

  it('Lepas hanya mengosongkan isian, berkas di Media tidak dihapus', async () => {
    const wrapper = mount(ImageUploader, {
      props: { modelValue: { id: 9, url: '/storage/media/cover.png', alt_text: 'Sampul' } },
    })
    await button(wrapper, 'Lepas').trigger('click')
    await flushPromises()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(wrapper.emitted('update:modelValue').at(-1)[0]).toBeNull()
  })

  it('menyimpan perubahan teks alternatif ke server saat kolom ditinggalkan', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: { id: 9, alt_text: 'Baru' } }))
    const wrapper = mount(ImageUploader, {
      props: {
        modelValue: { id: 9, url: '/a.png', alt_text: 'Lama' },
        'onUpdate:modelValue': (modelValue) => wrapper.setProps({ modelValue }),
      },
    })
    const input = wrapper.find('input[type="text"]')
    await input.trigger('change')
    expect(fetchMock).not.toHaveBeenCalled()

    // setValue mengirim input lalu change, seperti pemakai yang meninggalkan kolom.
    await input.setValue('Baru')
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toMatch(/\/admin\/media\/9$/)
    expect(options.method).toBe('PATCH')
    expect(JSON.parse(options.body)).toEqual({ alt_text: 'Baru' })
    expect(wrapper.text()).toContain('Teks alternatif tersimpan')
  })

  it('menampilkan pesan server lalu mencoba lagi dengan berkas yang sama', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(503, { message: 'Server sibuk.' }))
      .mockResolvedValueOnce(jsonResponse(201, { data: { id: 3, url: '/b.png', alt_text: 'A' } }))
    const wrapper = mount(ImageUploader, { props: { modelValue: null } })
    await wrapper.find('input[type="text"]').setValue('A')
    const file = new File(['x'], 'b.png', { type: 'image/png' })
    await wrapper.find('.dropzone').trigger('drop', { dataTransfer: { files: [file] } })
    await flushPromises()
    expect(wrapper.find('[role="alert"]').text()).toBe('Server sibuk.')

    await button(wrapper, 'Coba lagi').trigger('click')
    await flushPromises()
    expect(wrapper.emitted('uploaded')[0][0].id).toBe(3)
  })

  it('berkas yang ditolak server (422) menampilkan alasannya tanpa tombol Coba lagi', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(422, { message: 'x', errors: { file: ['Gambar rusak.'] } }),
    )
    const wrapper = mount(ImageUploader)
    await wrapper.find('input[type="text"]').setValue('A')
    const file = new File(['x'], 'b.png', { type: 'image/png' })
    await wrapper.find('.dropzone').trigger('drop', { dataTransfer: { files: [file] } })
    await flushPromises()
    expect(wrapper.find('[role="alert"]').text()).toBe('Gambar rusak.')
    expect(button(wrapper, 'Coba lagi')).toBeUndefined()
  })

  it('Batal menghentikan unggahan tanpa mengubah isian', async () => {
    fetchMock.mockReturnValue(new Promise(() => {}))
    const wrapper = mount(ImageUploader)
    await wrapper.find('input[type="text"]').setValue('A')
    const file = new File(['x'], 'b.png', { type: 'image/png' })
    await wrapper.find('.dropzone').trigger('drop', { dataTransfer: { files: [file] } })
    await button(wrapper, 'Batal').trigger('click')
    await flushPromises()
    expect(wrapper.find('progress').exists()).toBe(false)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  })
})
