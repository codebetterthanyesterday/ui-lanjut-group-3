import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, enableAutoUnmount } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { routes } from '@/router/routes'
import { setBreadcrumbLabel } from '@/composables/useBreadcrumb'
import { useAuth } from '@/composables/useAuth'
import App from '@/App.vue'

enableAutoUnmount(afterEach)

async function mountAt(path) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push(path)
  await router.isReady()
  const wrapper = mount(App, { global: { plugins: [router] } })
  await flushPromises()
  return { wrapper, router }
}

function crumbs(wrapper) {
  return wrapper.findAll('.crumbs li').map((li) => li.text())
}

beforeEach(() => {
  // Jangan memanggil backend sungguhan: permintaan yang terlambat bisa terbawa ke tes berikutnya.
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(null, { status: 503 })),
  )
  useAuth().user.value = { id: 1, name: 'Fathin', email: 'admin@portofolio.test' }
})

afterEach(async () => {
  await flushPromises()
  vi.unstubAllGlobals()
})

describe('AdminLayout', () => {
  it('rail memuat semua menu; dock memuat 4 menu utama dan Lainnya', async () => {
    const { wrapper } = await mountAt('/admin')
    const rail = wrapper.findAll('.admin-rail .rail-nav a').map((a) => a.text())
    const dock = wrapper.findAll('.admin-dock a').map((a) => a.attributes('aria-label'))

    expect(rail).toEqual([
      'Ikhtisar',
      'Pesan',
      'Proyek',
      'Kategori',
      'Anggota',
      'Media',
      'Tampilan situs',
    ])
    expect(dock).toEqual(['Ikhtisar', 'Proyek', 'Anggota', 'Pesan'])
    expect(wrapper.find('.admin-dock button').text()).toBe('Lainnya')
  })

  it('rail bisa diciutkan dan pilihannya diingat', async () => {
    const { wrapper } = await mountAt('/admin')
    await wrapper.find('button[aria-label="Ciutkan menu"]').trigger('click')
    expect(wrapper.find('.admin-layout').classes()).toContain('mini')
    expect(wrapper.findAll('.admin-rail .rail-nav a')).toHaveLength(7)
    wrapper.unmount()

    const { wrapper: next } = await mountAt('/admin')
    expect(next.find('.admin-layout').classes()).toContain('mini')
    await next.find('button[aria-label="Lebarkan menu"]').trigger('click')
    expect(next.find('.admin-layout').classes()).not.toContain('mini')
  })

  it('Lainnya di HP membuka lembar berisi menu yang tidak muat di dock', async () => {
    const { wrapper } = await mountAt('/admin')
    await wrapper.find('.admin-dock button').trigger('click')
    const sheet = document.body.querySelector('.more-list')
    expect([...sheet.querySelectorAll('a')].map((a) => a.textContent.trim())).toEqual([
      'Kategori',
      'Media',
      'Tampilan situs',
      'Akun & keamanan',
      'Pengaturan',
      'Tempat sampah',
      'Lihat situs',
    ])
    expect(sheet.querySelector('.logout')).not.toBeNull()
  })

  it('menu Proyek tetap aktif di halaman editor proyek', async () => {
    const { wrapper } = await mountAt('/admin/projects/7')
    const active = wrapper.findAll('.admin-dock a.active')

    expect(active).toHaveLength(1)
    expect(active[0].attributes('aria-label')).toBe('Proyek')
    expect(active[0].attributes('aria-current')).toBe('page')
  })

  it('menampilkan nama dan inisial admin yang masuk', async () => {
    const { wrapper } = await mountAt('/admin')
    expect(wrapper.find('.me .who b').text()).toBe('Fathin')
    // Avatar admin (E10-08): tanpa foto -> inisial nama.
    expect(wrapper.find('.me .admin-avatar .initials').attributes('data-initials')).toBe('F')
  })
})

describe('breadcrumb dinamis', () => {
  it('tidak tampil di halaman utama karena menu sudah menandainya', async () => {
    const { wrapper } = await mountAt('/admin')
    expect(crumbs(wrapper)).toEqual([])
  })

  it('halaman turunan memakai meta.parent: Admin / Proyek / Proyek Baru', async () => {
    const { wrapper } = await mountAt('/admin/projects/new')
    expect(crumbs(wrapper)).toEqual(['Admin', 'Proyek', 'Proyek Baru'])
    expect(wrapper.find('.crumbs a[href="/admin/projects"]').exists()).toBe(true)
    expect(wrapper.find('.crumbs [aria-current="page"]').text()).toBe('Proyek Baru')
  })

  it('label terakhir bisa diganti nama data: Admin / Proyek / <judul>', async () => {
    const { wrapper } = await mountAt('/admin/projects/7')

    setBreadcrumbLabel('Web Portofolio Tim')
    await flushPromises()

    expect(crumbs(wrapper)).toEqual(['Admin', 'Proyek', 'Web Portofolio Tim'])
  })

  it('label dinamis direset saat pindah halaman', async () => {
    const { wrapper, router } = await mountAt('/admin/projects/7')
    setBreadcrumbLabel('Web Portofolio Tim')

    await router.push('/admin/members/3')
    await flushPromises()

    expect(crumbs(wrapper)).toEqual(['Admin', 'Anggota', 'Ubah Anggota'])
  })
})

describe('MemberLayout menggunakan shell dashboard yang sama', () => {
  it('memiliki menu pribadi dan tidak memanggil API admin', async () => {
    await flushPromises()
    useAuth().user.value = { id: 9, name: 'Dina', role: 'member', member_id: 5 }
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            profile: { name: 'Dina', project_count: 2, slug: 'dina' },
            completion: 50,
            experience_count: 1,
          }),
          {
            headers: { 'Content-Type': 'application/json' },
          },
        ),
    )
    try {
      const { wrapper, router } = await mountAt('/member')
      const rail = wrapper.findAll('.admin-rail .rail-nav a').map((a) => a.text())
      expect(rail).toEqual([
        'Ikhtisar',
        'Profil saya',
        'Proyek saya',
        'Media',
        'Pratinjau',
        'Riwayat',
      ])
      expect(wrapper.findAll('.admin-dock a')).toHaveLength(4)
      expect(wrapper.find('.me .who b').text()).toBe('Dina')
      await vi.waitFor(() => expect(wrapper.find('.num').text()).toContain('50%'))
      expect(wrapper.findAll('a[href^="/admin"]')).toHaveLength(0)
      expect(wrapper.find('.admin-appbar a[aria-label="Akun"]').attributes('href')).toBe(
        '/member/account',
      )
      await router.push('/member/preview')
      await flushPromises()
      expect(wrapper.find('.rail-nav a.active').attributes('href')).toBe('/member/preview')
      expect(wrapper.find('.admin-dock button').classes()).toContain('active')
      expect(fetchMock.mock.calls.filter(([url]) => String(url).includes('/admin/'))).toEqual([])
      wrapper.unmount()
    } finally {
      fetchMock.mockRestore()
    }
  })

  it('menampilkan tautan kembali ke admin hanya pada akun admin tertaut', async () => {
    useAuth().user.value = { id: 1, name: 'Fathin', role: 'admin', member_id: 5 }
    const { wrapper } = await mountAt('/member/preview')
    expect(wrapper.find('.me a[href="/admin"]').exists()).toBe(true)
    wrapper.unmount()
  })
})
