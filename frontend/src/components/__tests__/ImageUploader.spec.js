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

  it('menolak format selain jpg/png/webp dan ukuran di atas 2 MB', async () => {
    const wrapper = mount(ImageUploader)
    await wrapper.find('input[type="text"]').setValue('Sampul')

    const pdf = new File(['abc'], 'dok.pdf', { type: 'application/pdf' })
    await wrapper.find('.dropzone').trigger('drop', { dataTransfer: { files: [pdf] } })
    expect(wrapper.find('[role="alert"]').text()).toContain('JPG, PNG, atau WebP')

    const bigFile = new File([new Uint8Array(2 * 1024 * 1024 + 10)], 'besar.jpg', {
      type: 'image/jpeg',
    })
    await wrapper.find('.dropzone').trigger('drop', { dataTransfer: { files: [bigFile] } })
    expect(wrapper.find('[role="alert"]').text()).toContain('2 MB')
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
    expect(wrapper.find('img').attributes('src')).toBe('/storage/media/cover.png')
  })

  it('menghapus gambar memanggil DELETE /api/admin/media/{id} dan mengosongkan model', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }))

    const wrapper = mount(ImageUploader, {
      props: {
        modelValue: { id: 9, url: '/storage/media/cover.png', alt_text: 'Sampul' },
      },
    })

    const delBtn = wrapper.findAll('button').find((b) => b.text().includes('Hapus'))
    await delBtn.trigger('click')
    await flushPromises()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/admin\/media\/9$/)
    expect(fetchMock.mock.calls[0][1].method).toBe('DELETE')
    expect(wrapper.emitted('update:modelValue').at(-1)[0]).toBeNull()
  })
})
