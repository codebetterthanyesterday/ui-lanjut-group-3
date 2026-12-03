import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { routes } from '@/router/routes'
import App from '@/App.vue'
import { resetProjectCount } from '@/composables/useProjects'

const MEMBERS = [
  {
    slug: 'fathin',
    name: 'Fathin Abrar',
    role: 'Frontend Developer',
    tone: 'blue',
    available: true,
  },
  { slug: 'yudi', name: 'Yudi Pratama', role: 'UI Designer', tone: 'sage', available: false },
]

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

async function mountAt(path) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push(path)
  await router.isReady()
  const wrapper = mount(App, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return { wrapper, router }
}

let wrapper

beforeEach(() => {
  resetProjectCount()
  vi.stubGlobal(
    'fetch',
    vi.fn((url) =>
      String(url).endsWith('/members')
        ? Promise.resolve(jsonResponse(200, { data: MEMBERS }))
        : Promise.resolve(jsonResponse(404, { message: 'Tidak ditemukan' })),
    ),
  )
})

afterEach(() => {
  wrapper?.unmount()
  vi.unstubAllGlobals()
})

describe('PublicLayout', () => {
  it('navbar desktop berisi Tentang, Tim, Karya, Kontak', async () => {
    ;({ wrapper } = await mountAt('/'))
    const links = wrapper.findAll('.navlinks > a, .navlinks > .dd > a').map((a) => a.text())

    expect(links).toEqual(['Tentang', 'Tim2', 'Karya', 'Kontak'])
  })

  it('angka kecil di Karya = jumlah karya dari API', async () => {
    fetch.mockImplementation((url) =>
      Promise.resolve(
        String(url).endsWith('/projects')
          ? jsonResponse(200, { data: [{ slug: 'a' }, { slug: 'b' }, { slug: 'c' }] })
          : jsonResponse(200, { data: MEMBERS }),
      ),
    )
    ;({ wrapper } = await mountAt('/'))

    expect(wrapper.find('.navlinks a[href="/projects"] sup').text()).toBe('3')
  })

  it('tautan Tim tetap aktif di halaman detail anggota', async () => {
    ;({ wrapper } = await mountAt('/team/fathin'))
    const active = wrapper.findAll('.navlinks .active').map((a) => a.text())

    expect(active).toEqual(['Tim2'])
  })

  it('dropdown Tim menampilkan anggota dari API saat di-hover', async () => {
    ;({ wrapper } = await mountAt('/'))
    expect(wrapper.find('.dd-menu').exists()).toBe(false)

    await wrapper.find('.dd').trigger('mouseenter')
    const names = wrapper.findAll('.dd-menu b').map((b) => b.text())

    expect(names).toEqual(['Fathin Abrar', 'Yudi Pratama'])
    expect(wrapper.findAll('.dd-menu .dot.off')).toHaveLength(1)
    expect(wrapper.find('.dd-all').text()).toBe('Lihat seluruh tim')
  })

  it('dropdown tetap bisa dibuka walau API anggota gagal', async () => {
    fetch.mockImplementation(() => Promise.resolve(jsonResponse(500, { message: 'Error' })))
    ;({ wrapper } = await mountAt('/'))

    await wrapper.find('.dd').trigger('mouseenter')

    expect(wrapper.findAll('.dd-menu b')).toHaveLength(0)
    expect(wrapper.find('.dd-all').exists()).toBe(true)
  })

  it('dock HP menandai tab Karya di halaman detail proyek', async () => {
    ;({ wrapper } = await mountAt('/projects/aplikasi-kasir'))
    const active = wrapper.findAll('.dock a.active')

    expect(active).toHaveLength(1)
    expect(active[0].attributes('aria-label')).toBe('Karya')
    expect(active[0].attributes('aria-current')).toBe('page')
  })

  it('app bar HP: tombol Kembali ke rute induk dan judul halaman', async () => {
    ;({ wrapper } = await mountAt('/about'))

    expect(wrapper.find('.ttl').text()).toBe('Tentang')
    expect(wrapper.find('[aria-label="Kembali"]').attributes('href')).toBe('/')
  })

  it('beranda tanpa tombol Kembali dan tanpa judul app bar', async () => {
    ;({ wrapper } = await mountAt('/'))

    expect(wrapper.find('[aria-label="Kembali"]').exists()).toBe(false)
    expect(wrapper.find('.ttl').text()).toBe('')
  })

  it('footer tampil di halaman biasa, tidak di halaman 404', async () => {
    ;({ wrapper } = await mountAt('/contact'))
    expect(wrapper.find('footer.site').exists()).toBe(true)
    wrapper.unmount()
    ;({ wrapper } = await mountAt('/tidak-ada'))
    expect(wrapper.find('footer.site').exists()).toBe(false)
  })
})
