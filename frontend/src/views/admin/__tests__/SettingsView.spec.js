import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { useToast } from '@/composables/useToast'
import SettingsView from '../SettingsView.vue'

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

async function mountView(presentation = false) {
  fetch.mockResolvedValueOnce(json(200, { data: { presentation } }))
  const wrapper = mount(SettingsView, { global: { stubs: { RouterLink: RouterLinkStub } } })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  localStorage.clear()
  useToast().toasts.value = []
  vi.stubGlobal('fetch', vi.fn())
})
afterEach(() => vi.unstubAllGlobals())

describe('SettingsView', () => {
  it('menyalakan mode presentasi dan mengabarkannya', async () => {
    const wrapper = await mountView()
    const button = wrapper.get('[role="switch"]')
    expect(button.attributes('aria-checked')).toBe('false')

    fetch.mockResolvedValueOnce(json(200, { data: { presentation: true } }))
    await button.trigger('click')
    await flushPromises()

    expect(wrapper.get('[role="switch"]').attributes('aria-checked')).toBe('true')
    expect(useToast().toasts.value[0].text).toBe('Mode presentasi tersedia.')
  })

  it('sakelar tetap di posisi semula bila gagal disimpan', async () => {
    const wrapper = await mountView(true)
    fetch.mockResolvedValueOnce(json(500, {}))
    await wrapper.get('[role="switch"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[role="switch"]').attributes('aria-checked')).toBe('true')
    expect(useToast().toasts.value[0].bad).toBe(true)
  })

  it('gagal memuat menampilkan tombol Coba lagi', async () => {
    fetch.mockResolvedValueOnce(json(500, {}))
    const wrapper = mount(SettingsView, { global: { stubs: { RouterLink: RouterLinkStub } } })
    await flushPromises()
    expect(wrapper.find('[role="switch"]').exists()).toBe(false)

    fetch.mockResolvedValueOnce(json(200, { data: { presentation: false } }))
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="switch"]').exists()).toBe(true)
  })
})
