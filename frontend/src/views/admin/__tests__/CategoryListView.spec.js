// Kelola kategori proyek beserta ikon (E10-07).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { routes } from '@/router/routes'
import { setAuthToken } from '@/composables/useApi'
import { useToast } from '@/composables/useToast'
import CategoryIcon from '@/components/CategoryIcon.vue'
import CategoryListView from '../CategoryListView.vue'

const json = (status, body) =>
  new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

const WEB = {
  id: 1,
  name: 'Web App',
  slug: 'web-app',
  sort_order: 1,
  icon_media_id: 9,
  icon: { id: 9, url: '/m/web.png', alt: 'Ikon web' },
  project_count: 3,
}
const UI = {
  id: 2,
  name: 'UI/UX',
  slug: 'ui-ux',
  sort_order: 2,
  icon_media_id: null,
  icon: null,
  project_count: 0,
}

let fetchMock
let calls
beforeEach(() => {
  calls = []
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  setAuthToken('token-admin')
  useToast().toasts.value = []
})
afterEach(() => {
  setAuthToken(null)
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

function route(handler) {
  fetchMock.mockImplementation(async (url, options = {}) => {
    const path = String(url).replace(/^.*\/api/, '')
    const method = options.method ?? 'GET'
    const body = typeof options.body === 'string' ? JSON.parse(options.body) : null
    calls.push({ path, method, body })
    return handler(path, method, body)
  })
}

async function mountView() {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push('/admin/categories')
  await router.isReady()
  const wrapper = mount(CategoryListView, {
    global: { plugins: [router] },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

const modal = () => document.querySelector('[role="dialog"]')

describe('CategoryListView', () => {
  it('daftar: ikon, nama, slug, dan jumlah proyek; placeholder huruf awal bila tanpa ikon', async () => {
    route(() => json(200, { data: [WEB, UI] }))
    const wrapper = await mountView()
    const rows = wrapper.findAll('tbody tr')
    expect(rows).toHaveLength(2)
    expect(rows[0].text()).toContain('Web App')
    expect(rows[0].text()).toContain('web-app')
    expect(rows[0].text()).toContain('3 proyek')
    expect(rows[0].find('img').attributes('src')).toBe('/m/web.png')
    expect(rows[1].find('.letter').attributes('data-letter')).toBe('U')
  })

  it('kosong dan galat memakai UiState', async () => {
    route(() => json(200, { data: [] }))
    expect((await mountView()).text()).toContain('Belum ada kategori')
    document.body.innerHTML = ''
    route(() => json(500, { message: 'Server error' }))
    expect((await mountView()).text()).toContain('Gagal memuat kategori')
  })

  it('tambah kategori lewat modal, galat 422 tampil di isian nama', async () => {
    route((path, method, body) => {
      if (method === 'POST' && body.name === 'Web App')
        return json(422, { message: 'x', errors: { name: ['Nama kategori sudah dipakai.'] } })
      if (method === 'POST')
        return json(201, { data: { ...UI, id: 3, name: body.name, slug: 'mobile' } })
      return json(200, { data: [WEB] })
    })
    const wrapper = await mountView()
    await wrapper.find('.add').trigger('click')
    const input = modal().querySelector('#category-name')
    input.value = 'Web App'
    input.dispatchEvent(new Event('input'))
    modal().querySelector('.save').click()
    await flushPromises()
    expect(modal().textContent).toContain('Nama kategori sudah dipakai.')

    input.value = 'Mobile'
    input.dispatchEvent(new Event('input'))
    modal().querySelector('.save').click()
    await flushPromises()
    expect(calls.at(-1)).toMatchObject({
      method: 'POST',
      body: { name: 'Mobile', icon_media_id: null },
    })
    expect(modal()).toBeNull()
    expect(wrapper.findAll('tbody tr')).toHaveLength(2)
    expect(useToast().toasts.value.at(-1).text).toBe('Kategori “Mobile” ditambahkan.')
  })

  it('ubah: modal terisi nama dan ikon; ikon bisa dilepas', async () => {
    route((path, method, body) =>
      method === 'PATCH'
        ? json(200, { data: { ...WEB, name: body.name, icon: null, icon_media_id: null } })
        : json(200, { data: [WEB] }),
    )
    const wrapper = await mountView()
    await wrapper.find('[aria-label="Ubah kategori Web App"]').trigger('click')
    expect(modal().querySelector('#category-name').value).toBe('Web App')
    expect(modal().querySelector('.logo-field img').getAttribute('src')).toBe('/m/web.png')
    modal().querySelector('[aria-label="Lepas ikon Web App"]').click()
    await flushPromises()
    modal().querySelector('.save').click()
    await flushPromises()
    expect(calls.at(-1)).toMatchObject({
      method: 'PATCH',
      path: '/admin/categories/1',
      body: { name: 'Web App', icon_media_id: null },
    })
  })

  it('hapus: konfirmasi menyebut jumlah proyek terdampak', async () => {
    route((path, method) => (method === 'DELETE' ? json(204) : json(200, { data: [WEB, UI] })))
    const wrapper = await mountView()
    await wrapper.find('[aria-label="Hapus kategori Web App"]').trigger('click')
    expect(modal().textContent).toContain('3 proyek memakai kategori ini')
    modal().querySelector('.confirm-delete').click()
    await flushPromises()
    expect(calls.at(-1)).toMatchObject({ method: 'DELETE', path: '/admin/categories/1' })
    expect(wrapper.findAll('tbody tr')).toHaveLength(1)
  })
})

describe('CategoryIcon', () => {
  it('ikon dari Media, atau huruf awal bernada tetap per slug', async () => {
    const withIcon = mount(CategoryIcon, {
      props: { icon: { url: '/m/a.png' }, name: 'Web', slug: 'web' },
    })
    expect(withIcon.find('img').attributes('src')).toBe('/m/a.png')
    expect(withIcon.attributes('aria-hidden')).toBe('true')
    await withIcon.find('img').trigger('error')
    expect(withIcon.find('.letter').attributes('data-letter')).toBe('W')

    const a = mount(CategoryIcon, { props: { name: 'Mobile', slug: 'mobile' } })
    const b = mount(CategoryIcon, { props: { name: 'Mobile', slug: 'mobile' } })
    expect(a.classes()).toEqual(b.classes())
    expect(a.text()).toBe('')
  })
})
