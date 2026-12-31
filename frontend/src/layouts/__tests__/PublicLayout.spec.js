import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { routes } from '@/router/routes'
import App from '@/App.vue'
import { resetProjectCount } from '@/composables/useProjects'
import { resetPageContent } from '@/composables/usePageContent'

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
  resetPageContent()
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
  it('tautan logo di header bernama merek situs walau tulisannya disembunyikan di HP', async () => {
    ;({ wrapper } = await mountAt('/'))
    expect(wrapper.find('.hdr .logo').attributes('aria-label')).toBe("3's Studio")
  })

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

  it('dock HP memuat Tentang dan hanya Tentang yang aktif di halamannya', async () => {
    ;({ wrapper } = await mountAt('/about'))

    expect(wrapper.findAll('.dock a').map((a) => a.text())).toEqual([
      'Beranda',
      'Tentang',
      'Tim',
      'Karya',
      'Kontak',
    ])
    expect(wrapper.findAll('.dock a.active').map((a) => a.text())).toEqual(['Tentang'])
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

  describe('konten Global dari CMS', () => {
    const GLOBAL = {
      identity: { name: 'Studio Baru', wordmark: 'SB.', tagline: 'Tagline baru.' },
      contact: { email: 'tim@example.test' },
      nav: {
        header: [
          { route: 'projects', label: 'Portofolio', visible: true },
          { route: 'team', label: 'Orang', visible: true },
          { route: 'about', label: 'Tentang', visible: false },
          { route: 'contact', label: '', visible: true },
        ],
        dock: [
          { route: 'contact', label: 'Sapa', visible: true },
          { route: 'home', label: 'Rumah', visible: true },
        ],
        admin_label: 'Pintu admin',
      },
      footer: { explore_title: 'Peta situs', copyright: '© 2027 Studio Baru' },
    }

    beforeEach(() => {
      vi.stubGlobal(
        'fetch',
        vi.fn((url) => {
          if (String(url).endsWith('/pages/global')) {
            return Promise.resolve(jsonResponse(200, { data: { key: 'global', content: GLOBAL } }))
          }
          return Promise.resolve(
            jsonResponse(200, String(url).endsWith('/members') ? { data: MEMBERS } : { data: [] }),
          )
        }),
      )
    })

    it('header mengikuti label, urutan, dan menu yang disembunyikan', async () => {
      ;({ wrapper } = await mountAt('/'))
      const links = wrapper.findAll('.navlinks > a, .navlinks > .dd > a').map((a) => a.text())

      // Tentang disembunyikan; label kosong kembali ke bawaan "Kontak".
      expect(links).toEqual(['Portofolio', 'Orang2', 'Kontak'])
      expect(wrapper.find('.logo').text()).toContain('Studio Baru')
      expect(wrapper.find('a[href="/login"].iconbtn').attributes('aria-label')).toBe('Pintu admin')
    })

    it('dock HP mengikuti urutan dan tab yang dipilih', async () => {
      ;({ wrapper } = await mountAt('/'))
      const tabs = wrapper.findAll('nav.dock a')

      expect(tabs.map((a) => a.text())).toEqual(['Sapa', 'Rumah'])
      expect(tabs[1].classes()).toContain('active')
    })

    it('Beranda mewakili Tentang bila Tentang tidak ada di dock', async () => {
      ;({ wrapper } = await mountAt('/about'))

      expect(wrapper.findAll('.dock a.active').map((a) => a.text())).toEqual(['Rumah'])
    })

    it('footer memakai identitas, judul kolom, dan hak cipta dari CMS', async () => {
      ;({ wrapper } = await mountAt('/'))
      const footer = wrapper.find('footer')

      expect(footer.find('.tagline').text()).toBe('Tagline baru.')
      expect(footer.find('h4').text()).toBe('Peta situs')
      // Peta situs tetap lengkap walau Tentang disembunyikan dari header.
      expect(footer.findAll('h4 + a, h4 ~ a').map((a) => a.text())).toContain('Tentang')
      expect(footer.text()).toContain('tim@example.test')
      expect(footer.find('.wordmark').text()).toBe('SB.')
      expect(footer.find('.fine').text()).toContain('© 2027 Studio Baru')
    })
  })
})
