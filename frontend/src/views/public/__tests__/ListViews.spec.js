import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { routes } from '@/router/routes'
import TeamView from '../TeamView.vue'
import ProjectsView from '../ProjectsView.vue'
import { resetPageContent } from '@/composables/usePageContent'

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

async function mountView(component) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push('/')
  await router.isReady()
  return mount(component, { global: { plugins: [router] } })
}

let fetchMock

beforeEach(() => {
  fetchMock = vi.fn()
  resetPageContent()
  // Konten halaman (CMS) dijawab terpisah agar fetchMock hanya melihat API data.
  vi.stubGlobal('fetch', (url, init) =>
    String(url).includes('/pages/')
      ? Promise.resolve(jsonResponse(404, { message: 'Tidak ditemukan' }))
      : fetchMock(url, init),
  )
})

afterEach(() => vi.unstubAllGlobals())

describe.each([
  ['TeamView', TeamView, { slug: 'fathin', name: 'Fathin', role: 'Frontend' }, 'Fathin'],
  ['ProjectsView', ProjectsView, { slug: 'kasir', title: 'Aplikasi Kasir' }, 'Aplikasi Kasir'],
])('%s memakai UiState', (_, View, item, label) => {
  it('loading lalu sukses menampilkan data', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: [item] }))
    const wrapper = await mountView(View)

    expect(wrapper.find('[aria-busy="true"]').exists()).toBe(true)
    await flushPromises()
    expect(wrapper.find('.list').text()).toContain(label)
  })

  it('daftar kosong menampilkan empty state', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: [] }))
    const wrapper = await mountView(View)
    await flushPromises()

    expect(wrapper.find('[role="status"] h3').text()).toMatch(/^Belum ada/)
  })

  it('error 500 lalu Coba lagi memanggil API ulang', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(500, { message: 'Server error' }))
      .mockResolvedValueOnce(jsonResponse(200, { data: [item] }))
    const wrapper = await mountView(View)
    await flushPromises()

    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    await wrapper.find('[role="alert"] button').trigger('click')
    await flushPromises()

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(wrapper.find('.list').text()).toContain(label)
  })
})
