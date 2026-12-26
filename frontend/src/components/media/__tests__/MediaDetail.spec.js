import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import MediaDetail from '../MediaDetail.vue'

const { apiFetch, apiUpload } = vi.hoisted(() => ({ apiFetch: vi.fn(), apiUpload: vi.fn() }))
vi.mock('@/composables/useApi', async (original) => ({
  ...(await original()),
  apiFetch,
  apiUpload,
}))

const media = {
  id: 3,
  url: '/m/3.png',
  original_name: 'tim.png',
  mime_type: 'image/png',
  size: 2048,
  alt_text: null,
  usages: [
    { type: 'project', id: 9, label: 'Sampul proyek "Gatra"', scope: 'active' },
    { type: 'setting', id: null, label: 'Logo situs', scope: 'active' },
  ],
}
const link = { props: ['to'], template: '<a :href="to"><slot /></a>' }
const mountDetail = (props = {}) =>
  mount(MediaDetail, {
    props: { media, endpoint: '/admin/media', ...props },
    global: { stubs: { Teleport: true, RouterLink: link } },
  })
const button = (wrapper, text) =>
  wrapper.findAll('.btn').find((b) => b.find('.lbl').text() === text)

describe('MediaDetail', () => {
  beforeEach(() => vi.resetAllMocks())

  it('menautkan pemakaian ke editornya di admin, dan hanya label di panel anggota', () => {
    const admin = mountDetail()
    expect(admin.findAll('.usages a').map((a) => a.attributes('href'))).toEqual([
      '/admin/projects/9',
    ])
    expect(admin.text()).toContain('Logo situs')
    expect(button(admin, 'Salin tautan')).toBeDefined()

    const member = mountDetail({ endpoint: '/member/media' })
    expect(member.find('.usages a').exists()).toBe(false)
    expect(member.text()).toContain('Sampul proyek "Gatra"')
    expect(button(member, 'Salin tautan')).toBeUndefined()
  })

  it('menyimpan teks alternatif dan menampilkan galat kolom', async () => {
    const wrapper = mountDetail()
    expect(button(wrapper, 'Simpan teks').attributes('aria-disabled')).toBe('true')
    await wrapper.find('.alt input').setValue('  Foto tim ')
    apiFetch.mockRejectedValueOnce({
      message: 'Gagal',
      fieldErrors: { alt_text: 'Terlalu panjang.' },
    })
    await wrapper.find('form.alt').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('Terlalu panjang.')

    const saved = { ...media, alt_text: 'Foto tim' }
    apiFetch.mockResolvedValueOnce({ data: saved })
    await wrapper.find('form.alt').trigger('submit')
    await flushPromises()
    expect(apiFetch).toHaveBeenLastCalledWith('/admin/media/3', {
      method: 'PATCH',
      body: { alt_text: 'Foto tim' },
    })
    expect(wrapper.emitted('updated')).toEqual([[saved]])
  })

  it('hanya tombol yang ditekan berputar, aksi lain dan dialog terkunci sampai selesai', async () => {
    const wrapper = mountDetail()
    let finish
    apiFetch.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
    await wrapper.find('.alt input').setValue('Foto tim')
    await wrapper.find('form.alt').trigger('submit')
    await wrapper.find('form.alt').trigger('submit')
    expect(apiFetch).toHaveBeenCalledTimes(1)
    expect(button(wrapper, 'Simpan teks').attributes('aria-busy')).toBe('true')
    expect(button(wrapper, 'Ganti berkas').attributes('aria-busy')).toBeUndefined()
    expect(button(wrapper, 'Ganti berkas').element.disabled).toBe(true)
    expect(wrapper.find('.form-lock').element.disabled).toBe(true)

    finish({ data: { ...media, alt_text: 'Foto tim' } })
    await flushPromises()
    expect(button(wrapper, 'Ganti berkas').element.disabled).toBe(false)
  })

  it('ganti berkas memakai id yang sama dan menolak jenis yang salah', async () => {
    const wrapper = mountDetail()
    const input = wrapper.find('input[type="file"]')
    const choose = async (file) => {
      Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
      await input.trigger('change')
      await flushPromises()
    }
    await choose(new File(['x'], 'cv.pdf', { type: 'application/pdf' }))
    expect(apiUpload).not.toHaveBeenCalled()
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)

    apiUpload.mockResolvedValue({ data: { ...media, url: '/m/baru.png' } })
    await choose(new File(['x'], 'baru.png', { type: 'image/png' }))
    expect(apiUpload.mock.calls[0][0]).toBe('/admin/media/3/replace')
    expect(wrapper.emitted('updated')[0][0].url).toBe('/m/baru.png')
  })
})
