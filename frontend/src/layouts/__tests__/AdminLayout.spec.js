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
  useAuth().user.value = { id: 1, name: 'Fathin', email: 'admin@portofolio.test' }
})

describe('AdminLayout', () => {
  it('rail dan dock berisi 5 menu utama', async () => {
    const { wrapper } = await mountAt('/admin')
    const rail = wrapper.findAll('.admin-rail .rail-nav:not(.secondary) a').map((a) => a.text())
    const dock = wrapper.findAll('.admin-dock a').map((a) => a.attributes('aria-label'))

    expect(rail).toEqual(['Ikhtisar', 'Proyek', 'Anggota', 'Pesan', 'Media'])
    expect(dock).toEqual(rail)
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

  it('app bar HP menampilkan judul halaman dari meta rute', async () => {
    const { wrapper } = await mountAt('/admin/messages')
    expect(wrapper.find('.appbar-title').text()).toBe('Pesan')
  })
})

describe('breadcrumb dinamis', () => {
  it('halaman utama: Admin / Ikhtisar', async () => {
    const { wrapper } = await mountAt('/admin')
    expect(crumbs(wrapper)).toEqual(['Admin', 'Ikhtisar'])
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
  it('memiliki lima menu pribadi, judul, breadcrumb dan tidak memanggil API admin', async () => {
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
      const rail = wrapper.findAll('.admin-rail .rail-nav:not(.secondary) a').map((a) => a.text())
      expect(rail).toEqual(['Ikhtisar', 'Proyek', 'Profil saya', 'Pratinjau', 'Media'])
      expect(wrapper.findAll('.admin-dock a').map((a) => a.attributes('aria-label'))).toEqual(rail)
      expect(crumbs(wrapper)).toEqual(['Anggota', 'Ikhtisar'])
      expect(wrapper.find('.me .who b').text()).toBe('Dina')
      expect(wrapper.find('.appbar-title').text()).toBe('Ikhtisar')
      await vi.waitFor(() => expect(wrapper.find('.num').text()).toContain('50%'))
      expect(wrapper.findAll('a[href^="/admin"]')).toHaveLength(0)
      expect(wrapper.find('.admin-appbar a[aria-label="Riwayat"]').attributes('href')).toBe(
        '/member/history',
      )
      expect(wrapper.find('.admin-appbar a[aria-label="Akun"]').attributes('href')).toBe(
        '/member/account',
      )
      await router.push('/member/preview')
      await flushPromises()
      expect(wrapper.find('.admin-dock a.active').attributes('href')).toBe('/member/preview')
      expect(crumbs(wrapper)).toEqual(['Anggota', 'Pratinjau'])
      expect(fetchMock.mock.calls.filter(([url]) => String(url).includes('/admin/'))).toEqual([])
      wrapper.unmount()
    } finally {
      fetchMock.mockRestore()
    }
  })

  it('menampilkan tautan kembali ke admin hanya pada akun admin tertaut', async () => {
    useAuth().user.value = { id: 1, name: 'Fathin', role: 'admin', member_id: 5 }
    const { wrapper } = await mountAt('/member/preview')
    expect(wrapper.find('.rail-nav.secondary a[href="/admin"]').exists()).toBe(true)
    wrapper.unmount()
  })
})
