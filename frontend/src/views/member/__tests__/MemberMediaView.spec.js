import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { apiFetch, apiUpload } from '@/composables/useApi'
import MemberMediaView from '../MemberMediaView.vue'

vi.mock('@/composables/useApi', () => ({
  apiFetch: vi.fn(),
  apiUpload: vi.fn(),
  authToken: { value: 'member-token' },
}))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }))

const record = (id, name, type) => ({
  id,
  original_name: name,
  mime_type: type,
  size: 1000,
  url: '/media/' + id,
})
const image = () => new File(['image'], 'foto.png', { type: 'image/png', lastModified: 1 })
const pdf = () => new File(['pdf'], 'cv.pdf', { type: 'application/pdf', lastModified: 2 })
let wrapper
let stored

async function mountMedia() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/member/media', component: MemberMediaView },
      { path: '/member/profile', component: { template: '<div />' } },
    ],
  })
  await router.push('/member/media')
  await router.isReady()
  wrapper = mount(
    { template: '<RouterView />' },
    {
      global: { plugins: [router], stubs: { Teleport: true } },
    },
  )
  await flushPromises()
  return wrapper
}

async function drop(files) {
  await wrapper.find('.dropzone').trigger('drop', { dataTransfer: { files } })
}

function button(text) {
  return wrapper.findAll('button').find((node) => node.text().includes(text))
}

beforeEach(() => {
  stored = []
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview')
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  apiFetch.mockReset()
  apiUpload.mockReset()
  // Unggahan diteruskan ke tiruan apiFetch supaya satu tempat meniru server.
  apiUpload.mockImplementation((path, body) => apiFetch(path, { method: 'POST', body }))
  apiFetch.mockImplementation(async (path, options) => {
    if (options?.method === 'POST') {
      const file = options.body.get('file')
      const data = record(stored.length + 1, file.name, file.type)
      stored.unshift(data)
      return { data }
    }
    if (options?.method === 'DELETE') {
      stored = stored.filter((item) => path !== '/member/media/' + item.id)
      return null
    }
    const type = options?.query?.type
    return {
      data: stored.filter(
        (item) => !type || (type === 'pdf') === (item.mime_type === 'application/pdf'),
      ),
    }
  })
})

afterEach(() => {
  wrapper?.unmount()
  vi.restoreAllMocks()
})

describe('MemberMediaView', () => {
  it('menyorot drop zone dan mengantrekan beberapa berkas tanpa langsung mengirim', async () => {
    await mountMedia()
    const zone = wrapper.find('.dropzone')
    await zone.trigger('dragenter', { dataTransfer: { types: ['Files'] } })
    expect(zone.classes()).toContain('dragging')
    await drop([image(), pdf()])
    expect(zone.classes()).not.toContain('dragging')
    expect(wrapper.findAll('.queue-row')).toHaveLength(2)
    expect(wrapper.find('.queue-thumb img').attributes('src')).toBe('blob:preview')
    expect(wrapper.text()).toContain('Unggah 2 berkas')
    expect(apiFetch.mock.calls.filter(([, opt]) => opt?.method === 'POST')).toHaveLength(0)
    await button('Unggah 2 berkas').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.queue-row.done')).toHaveLength(2)
    expect(wrapper.findAll('.media-card')).toHaveLength(2)
    expect(
      apiFetch.mock.calls
        .filter(([, opt]) => opt?.method === 'POST')
        .map(([path, opt]) => [path, opt.body.get('file').name]),
    ).toEqual([
      ['/member/media', 'foto.png'],
      ['/member/media', 'cv.pdf'],
    ])
    await button('Bersihkan yang berhasil').trigger('click')
    expect(wrapper.findAll('.queue-row')).toHaveLength(0)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview')
    expect(wrapper.findAll('.media-card')).toHaveLength(2)
  })

  it('menolak tipe tidak didukung, ukuran terlalu besar, berkas kosong, dan duplikat', async () => {
    await mountMedia()
    await drop([
      image(),
      image(),
      new File(['x'], 'data.exe', { type: 'application/octet-stream' }),
      new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'huge.pdf', { type: 'application/pdf' }),
      new File([], 'empty.pdf', { type: 'application/pdf' }),
    ])
    expect(wrapper.findAll('.queue-row')).toHaveLength(1)
    expect(wrapper.find('.problems').text()).toContain('sudah ada dalam antrean')
    expect(wrapper.find('.problems').text()).toContain('format tidak didukung')
    expect(wrapper.find('.problems').text()).toContain('huge.pdf')
    expect(wrapper.find('.problems').text()).toContain('empty.pdf')
  })

  it('mendukung pemilih berkas dan mengeluarkan berkas sebelum unggah', async () => {
    await mountMedia()
    const input = wrapper.find('input[type=file]')
    Object.defineProperty(input.element, 'files', { value: [pdf()], configurable: true })
    await input.trigger('change')
    expect(wrapper.find('.queue-row').text()).toContain('cv.pdf')
    await wrapper.find('button[aria-label="Keluarkan cv.pdf dari antrean"]').trigger('click')
    expect(wrapper.findAll('.queue-row')).toHaveLength(0)
    expect(apiFetch.mock.calls.filter(([, opt]) => opt?.method === 'POST')).toHaveLength(0)
  })

  it('mencoba ulang hanya berkas gagal, menampilkan pesan server, dan mempertahankan yang berhasil', async () => {
    const defaultImpl = apiFetch.getMockImplementation()
    let fail = true
    apiFetch.mockImplementation(async (path, options) => {
      if (options?.method === 'POST' && options.body.get('file').name === 'cv.pdf' && fail) {
        fail = false
        throw { fieldErrors: { file: 'Berkas rusak.' } }
      }
      return defaultImpl(path, options)
    })
    await mountMedia()
    await drop([image(), pdf()])
    await button('Unggah 2 berkas').trigger('click')
    await flushPromises()
    expect(wrapper.find('.queue-row.failed').text()).toContain('Berkas rusak.')
    expect(wrapper.findAll('.queue-row.done')).toHaveLength(1)
    await button('Unggah 1 berkas').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.queue-row.done')).toHaveLength(2)
    expect(
      apiFetch.mock.calls
        .filter(([, opt]) => opt?.method === 'POST')
        .map(([, opt]) => opt.body.get('file').name),
    ).toEqual(['foto.png', 'cv.pdf', 'cv.pdf'])
  })

  it('membatalkan unggahan mengembalikan berkas ke antrean', async () => {
    await mountMedia()
    apiUpload.mockImplementation(
      (path, body, { signal }) =>
        new Promise((resolve, reject) =>
          signal.addEventListener('abort', () => reject(new DOMException('', 'AbortError'))),
        ),
    )
    await drop([image(), pdf()])
    await button('Unggah 2 berkas').trigger('click')
    await button('Batalkan unggahan').trigger('click')
    await flushPromises()
    expect(apiUpload).toHaveBeenCalledTimes(1)
    expect(wrapper.findAll('.queue-row.ready')).toHaveLength(2)
  })

  it('menampilkan pemakaian saat ditolak, dan meminta konfirmasi untuk riwayat', async () => {
    stored = [record(1, 'foto.png', 'image/png')]
    await mountMedia()
    const list = apiFetch.getMockImplementation()
    const reject = (can_force, label) =>
      apiFetch.mockImplementation(async (path, options) => {
        if (options?.method === 'DELETE' && !options.query.force) {
          throw {
            status: 409,
            payload: { message: 'Masih dipakai.', usages: [{ label }], can_force },
          }
        }
        return list(path, options)
      })

    reject(false, 'Foto Dina')
    await wrapper.find('button[aria-label="Hapus foto.png"]').trigger('click')
    await wrapper.find('[role=dialog] .btn.danger').trigger('click')
    await flushPromises()
    expect(wrapper.find('[role=dialog]').text()).toContain('Foto Dina')
    expect(wrapper.find('[role=dialog] .btn.danger').exists()).toBe(false)
    await button('Tutup').trigger('click')

    reject(true, 'Riwayat profil Dina')
    await wrapper.find('button[aria-label="Hapus foto.png"]').trigger('click')
    await wrapper.find('[role=dialog] .btn.danger').trigger('click')
    await flushPromises()
    await button('Tetap hapus').trigger('click')
    await flushPromises()
    expect(apiFetch).toHaveBeenCalledWith('/member/media/1', {
      method: 'DELETE',
      query: { force: 1 },
    })
    expect(wrapper.findAll('.media-card')).toHaveLength(0)
  })

  it('menyaring pustaka di server serta memindahkan berkas ke Tempat Sampah', async () => {
    stored = [record(1, 'foto.png', 'image/png'), record(2, 'cv.pdf', 'application/pdf')]
    await mountMedia()
    await wrapper.find('select[aria-label="Jenis media"]').setValue('pdf')
    await flushPromises()
    expect(wrapper.findAll('.media-card')).toHaveLength(1)
    expect(wrapper.find('.media-card').text()).toContain('cv.pdf')
    await wrapper.find('button[aria-label="Hapus cv.pdf"]').trigger('click')
    expect(wrapper.find('[role=dialog]').text()).toContain('bisa dipulihkan selama 30 hari')
    await wrapper.find('[role=dialog] .btn.danger').trigger('click')
    await flushPromises()
    expect(stored.map((item) => item.id)).toEqual([1])
    expect(wrapper.findAll('.media-card')).toHaveLength(0)
    expect(wrapper.text()).toContain('Tidak ada berkas yang cocok')
  })

  it('Tempat Sampah: menampilkan sisa hari dan memulihkan berkas', async () => {
    await mountMedia()
    apiFetch.mockImplementation(async (path, options) => {
      if (path.endsWith('/restore')) return {}
      const item = { ...record(7, 'lama.png', 'image/png'), deleted_at: new Date().toISOString() }
      return { data: options?.query?.trashed ? [item] : [] }
    })
    await button('Tempat Sampah').trigger('click')
    await flushPromises()
    expect(wrapper.find('.media-card').text()).toContain('30 hari')
    await wrapper.find('[aria-label="Pulihkan lama.png"]').trigger('click')
    await flushPromises()
    expect(apiFetch).toHaveBeenCalledWith('/member/media/7/restore', { method: 'POST' })
    expect(wrapper.findAll('.media-card')).toHaveLength(0)
  })

  it('menghapus beberapa berkas sekaligus dan melaporkan yang masih dipakai', async () => {
    stored = [record(1, 'a.png', 'image/png'), record(2, 'b.png', 'image/png')]
    await mountMedia()
    const base = apiFetch.getMockImplementation()
    apiFetch.mockImplementation(async (path, options) => {
      if (options?.method === 'DELETE' && path.endsWith('/2')) {
        throw {
          status: 409,
          payload: {
            message: 'Masih dipakai.',
            usages: [{ label: 'Foto Dina' }],
            can_force: false,
          },
        }
      }
      return base(path, options)
    })
    for (const box of wrapper.findAll('.pick input')) await box.setValue(true)
    expect(wrapper.text()).toContain('2 dipilih')
    await wrapper.find('.library-bar .btn.danger').trigger('click')
    await wrapper.find('[role=dialog] .btn.danger').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.media-card')).toHaveLength(1)
    expect(wrapper.find('[role=dialog]').text()).toContain('Foto Dina')
    expect(button('Tetap hapus')).toBeUndefined()
  })
})
