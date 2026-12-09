import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { routes } from '@/router/routes'
import { setAuthToken } from '@/composables/useApi'
import TrashView from '../TrashView.vue'

const json = (status, body) =>
  new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: status === 204 ? {} : { 'Content-Type': 'application/json' },
  })

beforeEach(() => {
  setAuthToken('token-admin')
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => {
  setAuthToken(null)
  vi.unstubAllGlobals()
})

describe('Admin TrashView', () => {
  it('menampilkan daftar item terhapus dan memulihkan item', async () => {
    const items = [
      {
        id: 5,
        type: 'message',
        type_label: 'Pesan',
        title: 'Laras Wijaya',
        subtitle: 'MSG-26-0005 · Website',
        deleted_at: '2026-12-09T10:00:00+07:00',
      },
    ]

    fetch
      .mockResolvedValueOnce(
        json(200, { data: items, counts: { all: 1, message: 1, project: 0, member: 0 } }),
      )
      .mockResolvedValueOnce(json(200, { message: 'Data berhasil dipulihkan.' }))
      .mockResolvedValueOnce(
        json(200, { data: [], counts: { all: 0, message: 0, project: 0, member: 0 } }),
      )
      .mockResolvedValueOnce(
        json(200, { data: [], counts: { all: 0, message: 0, project: 0, member: 0 } }),
      )

    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push('/admin/trash')
    await router.isReady()

    const wrapper = mount(TrashView, { global: { plugins: [router] } })
    await flushPromises()

    expect(wrapper.text()).toContain('Laras Wijaya')
    // Klik tombol Pulihkan di tabel
    const restoreBtn = wrapper.findAll('button').find((b) => b.text().includes('Pulihkan'))
    await restoreBtn.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Tempat sampah kosong')
  })
})
