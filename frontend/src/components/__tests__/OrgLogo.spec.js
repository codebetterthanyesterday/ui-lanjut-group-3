// Logo organisasi dan isian logo ringkas (E10-06).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { setAuthToken } from '@/composables/useApi'
import OrgLogo from '../OrgLogo.vue'
import LogoField from '../admin/LogoField.vue'

describe('OrgLogo', () => {
  it('logo ada: gambar contain dengan alt dari Media', () => {
    const wrapper = mount(OrgLogo, {
      props: {
        logo: { url: '/m/gatra.png', alt: 'Logo Gatra' },
        org: 'Gatra Studio',
        tone: 'sage',
      },
    })
    const img = wrapper.find('img')
    expect(img.attributes()).toMatchObject({
      src: '/m/gatra.png',
      alt: 'Logo Gatra',
      loading: 'lazy',
    })
    expect(img.attributes('style')).toContain('object-fit: contain')
  })

  it('logo kosong: inisial 1-2 huruf bernada tone anggota', () => {
    const two = mount(OrgLogo, { props: { org: 'Lab RPL (Rekayasa)', tone: 'lime' } })
    expect(two.find('.initials').text()).toBe('LR')
    expect(two.find('.initials').attributes('aria-label')).toBe('Lab RPL (Rekayasa)')
    expect(two.classes()).toContain('lime')
    expect(
      mount(OrgLogo, { props: { org: "3's Studio" } })
        .find('.initials')
        .text(),
    ).toBe('3S')
    expect(
      mount(OrgLogo, { props: { org: 'Freelance' } })
        .find('.initials')
        .text(),
    ).toBe('F')
    expect(mount(OrgLogo, { props: { org: '', tone: 'ungu' } }).classes()).toContain('blue')
  })

  it('logo gagal dimuat: kembali ke inisial', async () => {
    const wrapper = mount(OrgLogo, {
      props: { logo: { url: '/hilang.png', alt: '' }, org: 'Gatra Studio' },
    })
    await wrapper.find('img').trigger('error')
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.find('.initials').text()).toBe('GS')
  })
})

describe('LogoField', () => {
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

  const mountField = (value = null) => {
    const wrapper = mount(LogoField, {
      props: {
        modelValue: value,
        org: 'Gatra Studio',
        'onUpdate:modelValue': (next) => wrapper.setProps({ modelValue: next }),
      },
    })
    return wrapper
  }
  const pick = async (wrapper, file) => {
    const input = wrapper.find('input[type="file"]')
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
    await input.trigger('change')
    await flushPromises()
  }

  it('unggah logo ke /admin/media dengan alt "Logo <org>", lalu model terisi', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ data: { id: 7, url: '/m/7.png', alt_text: 'Logo Gatra Studio' } }),
        {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        },
      ),
    )
    const wrapper = mountField()
    expect(wrapper.find('button').text()).toBe('Unggah logo')
    await pick(wrapper, new File(['png'], 'logo.png', { type: 'image/png' }))

    const [url, options] = fetchMock.mock.calls[0]
    expect(String(url)).toMatch(/\/admin\/media$/)
    expect(options.body.get('alt_text')).toBe('Logo Gatra Studio')
    expect(wrapper.props('modelValue')).toEqual({
      id: 7,
      url: '/m/7.png',
      alt: 'Logo Gatra Studio',
    })
    expect(wrapper.find('img').attributes('src')).toBe('/m/7.png')
  })

  it('menolak format/ukuran salah tanpa mengunggah; Lepas mengosongkan tanpa menghapus Media', async () => {
    const wrapper = mountField({ id: 3, url: '/m/3.png', alt: '' })
    await pick(wrapper, new File(['x'], 'logo.gif', { type: 'image/gif' }))
    expect(wrapper.find('[role="alert"]').text()).toContain('Format gambar')
    expect(fetchMock).not.toHaveBeenCalled()

    await wrapper.find('[aria-label="Lepas logo Gatra Studio"]').trigger('click')
    expect(wrapper.props('modelValue')).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
