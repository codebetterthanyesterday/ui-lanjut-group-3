import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { useProjects, useProject, useProjectCount, resetProjectCount } from '../useProjects'
import { setAuthToken } from '../useApi'
import { forgetPageHints } from '@/router/transition'

function jsonResponse(status, body) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const SAMPLE_PROJECTS = [
  {
    id: 1,
    slug: 'gatra-tiket',
    title: 'Gatra Tiket',
    summary: 'Platform tiket acara komunitas.',
    category: 'Web App',
    category_slug: 'web-app',
    year: 2026,
    client: 'Komunitas Musik Bandung',
    status: 'published',
    featured: true,
    sort_order: 2,
    tone: 'blue',
    stack: ['Vue 3', 'Laravel'],
  },
  {
    id: 2,
    slug: 'sehatku-design-system',
    title: 'Sehatku Design System',
    summary: 'Design system dan alur booking dokter.',
    category: 'UI/UX',
    category_slug: 'ui-ux',
    year: 2025,
    client: 'Klinik Sehatku',
    status: 'published',
    featured: true,
    sort_order: 1,
    tone: 'lime',
    stack: ['Figma', 'Design Tokens'],
  },
  {
    id: 3,
    slug: 'kopi-kala-pos',
    title: 'Kopi Kala POS',
    summary: 'Aplikasi kasir dengan mode offline.',
    category: 'Mobile',
    category_slug: 'mobile',
    year: 2025,
    client: 'Kopi Kala',
    status: 'draft',
    featured: false,
    sort_order: 1,
    tone: 'sage',
    stack: ['Vue 3', 'Capacitor'],
  },
  {
    id: 4,
    slug: 'arsip-desa-api',
    title: 'Arsip Desa API',
    summary: 'Layanan pencarian dokumen desa.',
    category: 'Web App',
    category_slug: 'web-app',
    year: 2024,
    client: 'Kabupaten',
    status: 'archived',
    featured: false,
    sort_order: 3,
    tone: 'blue',
    stack: ['Laravel', 'PostgreSQL'],
  },
]

let fetchMock

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  setAuthToken('token-admin')
  resetProjectCount()
  forgetPageHints()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useProjects: state awal & pengambilan data', () => {
  it('state awal kosong, belum loaded, tanpa error', () => {
    const store = useProjects()

    expect(store.projects.value).toEqual([])
    expect(store.meta.value).toBeNull()
    expect(store.currentProject.value).toBeNull()
    expect(store.loading.value).toBe(false)
    expect(store.loaded.value).toBe(false)
    expect(store.error.value).toBeNull()
    expect(store.saving.value).toBe(false)
    expect(store.saveError.value).toBeNull()
    expect(store.fieldErrors.value).toEqual({})
  })

  it('fetchProjects memuat proyek publik, mengatur loading & loaded, dan meneruskan query', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, { data: SAMPLE_PROJECTS.slice(0, 2), meta: { total: 2 } }),
    )
    const { projects, meta, loading, loaded, error, fetchProjects } = useProjects()

    const pending = fetchProjects({ category: 'web-app', featured: 1 })
    expect(loading.value).toBe(true)
    await pending

    expect(loading.value).toBe(false)
    expect(loaded.value).toBe(true)
    expect(error.value).toBeNull()
    expect(projects.value).toHaveLength(2)
    expect(meta.value).toEqual({ total: 2 })
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/projects\?category=web-app&featured=1$/)
  })

  it('fetchProjects menyimpan error saat API gagal lalu bersih saat coba lagi berhasil', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(500, { message: 'Server error' }))
      .mockResolvedValueOnce(jsonResponse(200, { data: [SAMPLE_PROJECTS[0]] }))
    const { projects, loaded, error, fetchProjects } = useProjects()

    await fetchProjects()
    expect(loaded.value).toBe(false)
    expect(error.value.status).toBe(500)
    expect(projects.value).toEqual([])

    await fetchProjects()
    expect(loaded.value).toBe(true)
    expect(error.value).toBeNull()
    expect(projects.value).toHaveLength(1)
  })

  it('fetchAdminProjects dan fetchAdminProject memanggil endpoint admin', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: SAMPLE_PROJECTS, meta: { total: 4 } }))
      .mockResolvedValueOnce(jsonResponse(200, { data: SAMPLE_PROJECTS[2] }))
    const store = useProjects()

    await store.fetchAdminProjects({ status: 'draft', search: 'kopi' })
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/admin\/projects\?status=draft&search=kopi$/)
    expect(store.projects.value).toHaveLength(4)

    await store.fetchAdminProject(3)
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/admin\/projects\/3$/)
    expect(store.currentProject.value.slug).toBe('kopi-kala-pos')
  })
})

describe('useProjects: computed filter & pengurutan', () => {
  it('menyaring berdasarkan search, category, status, dan featuredOnly', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: SAMPLE_PROJECTS }))
    const store = useProjects()
    await store.fetchAdminProjects()

    // Filter kata kunci dari stack
    store.search.value = 'laravel'
    expect(store.filteredProjects.value.map((p) => p.id)).toEqual([1, 4])

    // Tambah filter kategori (bisa lewat slug atau nama kategori)
    store.category.value = 'web-app'
    expect(store.filteredProjects.value.map((p) => p.id)).toEqual([1, 4])

    // Tambah filter status
    store.status.value = 'published'
    expect(store.filteredProjects.value.map((p) => p.id)).toEqual([1])

    // Reset filter mengembalikan semua proyek
    store.resetFilters()
    expect(store.filteredProjects.value).toHaveLength(4)

    // Filter kategori pakai nama & featuredOnly
    store.category.value = 'UI/UX'
    store.featuredOnly.value = true
    expect(store.filteredProjects.value.map((p) => p.id)).toEqual([2])
  })

  it('mengurutkan proyek sesuai sortBy tanpa memutasi projects asli', async () => {
    const unordered = [
      SAMPLE_PROJECTS[3],
      SAMPLE_PROJECTS[2],
      SAMPLE_PROJECTS[1],
      SAMPLE_PROJECTS[0],
    ]
    fetchMock.mockResolvedValue(jsonResponse(200, { data: unordered }))
    const store = useProjects()
    await store.fetchAdminProjects()

    // Default 'featured': unggulan dulu (2026 lalu 2025), baru non-unggulan (2025 lalu 2024)
    expect(store.sortedProjects.value.map((p) => p.id)).toEqual([1, 2, 3, 4])

    // Terbaru (tahun descending)
    store.sortBy.value = 'newest'
    expect(store.sortedProjects.value.map((p) => p.id)).toEqual([1, 3, 2, 4])

    // Terlama (tahun ascending)
    store.sortBy.value = 'oldest'
    expect(store.sortedProjects.value.map((p) => p.id)).toEqual([4, 3, 2, 1])

    // Judul A-Z & Z-A
    store.sortBy.value = 'title-asc'
    expect(store.sortedProjects.value.map((p) => p.title)).toEqual([
      'Arsip Desa API',
      'Gatra Tiket',
      'Kopi Kala POS',
      'Sehatku Design System',
    ])

    store.sortBy.value = 'title-desc'
    expect(store.sortedProjects.value.map((p) => p.title)).toEqual([
      'Sehatku Design System',
      'Kopi Kala POS',
      'Gatra Tiket',
      'Arsip Desa API',
    ])

    // Urutan array asli tetap tidak berubah
    expect(store.projects.value.map((p) => p.id)).toEqual([4, 3, 2, 1])
  })

  it('menghitung featuredProjects, categories, dan statusCounts', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: SAMPLE_PROJECTS }))
    const store = useProjects()
    await store.fetchAdminProjects()

    expect(store.featuredProjects.value.map((p) => p.id)).toEqual([1, 2])
    expect(store.categories.value).toEqual([
      { slug: 'web-app', name: 'Web App', count: 2 },
      { slug: 'ui-ux', name: 'UI/UX', count: 1 },
      { slug: 'mobile', name: 'Mobile', count: 1 },
    ])
    expect(store.statusCounts.value).toEqual({
      all: 4,
      published: 2,
      draft: 1,
      archived: 1,
    })
  })
})

describe('useProjects: CRUD admin', () => {
  it('createProject mengirim POST dan menambah item ke daftar', async () => {
    const created = { id: 10, slug: 'proyek-baru', title: 'Proyek Baru', status: 'draft' }
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: [SAMPLE_PROJECTS[0]] }))
      .mockResolvedValueOnce(jsonResponse(201, { data: created }))
    const store = useProjects()
    await store.fetchAdminProjects()

    const result = await store.createProject({ title: 'Proyek Baru' })

    expect(result).toEqual(created)
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/admin\/projects$/)
    expect(fetchMock.mock.calls[1][1].method).toBe('POST')
    expect(store.projects.value[0]).toEqual(created)
  })

  it('createProject menangani validasi 422 ke fieldErrors tanpa merusak daftar', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: [SAMPLE_PROJECTS[0]] }))
      .mockResolvedValueOnce(
        jsonResponse(422, {
          message: 'Judul wajib diisi.',
          errors: { title: ['Judul wajib diisi.'] },
        }),
      )
    const store = useProjects()
    await store.fetchAdminProjects()

    const result = await store.createProject({ title: '' })

    expect(result).toBeNull()
    expect(store.saveError.value.status).toBe(422)
    expect(store.fieldErrors.value).toEqual({ title: 'Judul wajib diisi.' })
    expect(store.projects.value).toHaveLength(1)
  })

  it('updateProject, updateProjectStatus, dan toggleProjectFeatured memperbarui item di daftar', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: [SAMPLE_PROJECTS[2]] }))
      .mockResolvedValueOnce(
        jsonResponse(200, { data: { ...SAMPLE_PROJECTS[2], title: 'Kopi Kala v2' } }),
      )
      .mockResolvedValueOnce(
        jsonResponse(200, {
          data: { ...SAMPLE_PROJECTS[2], title: 'Kopi Kala v2', status: 'published' },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(200, {
          data: {
            ...SAMPLE_PROJECTS[2],
            title: 'Kopi Kala v2',
            status: 'published',
            featured: true,
          },
        }),
      )
    const store = useProjects()
    await store.fetchAdminProjects()

    await store.updateProject(3, { title: 'Kopi Kala v2' })
    expect(fetchMock.mock.calls[1][1].method).toBe('PUT')
    expect(store.projects.value[0].title).toBe('Kopi Kala v2')

    await store.updateProjectStatus(3, 'published')
    expect(fetchMock.mock.calls[2][1].method).toBe('PATCH')
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({ status: 'published' })
    expect(store.projects.value[0].status).toBe('published')

    await store.toggleProjectFeatured(3)
    expect(fetchMock.mock.calls[3][1].method).toBe('PATCH')
    expect(JSON.parse(fetchMock.mock.calls[3][1].body)).toEqual({ is_featured: true })
    expect(store.projects.value[0].featured).toBe(true)
  })

  it('deleteProject menghapus item saat 204 dan mempertahankan saat gagal', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: SAMPLE_PROJECTS.slice(0, 2) }))
      .mockResolvedValueOnce(jsonResponse(500, { message: 'Gagal' }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    const store = useProjects()
    await store.fetchAdminProjects()

    const failed = await store.deleteProject(1)
    expect(failed).toBe(false)
    expect(store.saveError.value.status).toBe(500)
    expect(store.projects.value).toHaveLength(2)

    const deleted = await store.deleteProject(1)
    expect(deleted).toBe(true)
    expect(store.saveError.value).toBeNull()
    expect(store.projects.value.map((p) => p.id)).toEqual([2])
  })

  it('removeLocalProject dan restoreLocalProject mendukung pola Urungkan', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: SAMPLE_PROJECTS.slice(0, 3) }))
    const store = useProjects()
    await store.fetchAdminProjects()

    const snapshot = store.removeLocalProject(2)
    expect(store.projects.value.map((p) => p.id)).toEqual([1, 3])

    store.restoreLocalProject(snapshot.project, snapshot.index)
    expect(store.projects.value.map((p) => p.id)).toEqual([1, 2, 3])
  })
})

describe('useProject & useProjectCount', () => {
  it('useProject memuat detail proyek berdasarkan slug', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: SAMPLE_PROJECTS[0] }))
    const { project, loading, loaded, error, fetchProject } = useProject()

    await fetchProject('gatra-tiket')

    expect(fetchMock.mock.calls[0][0]).toMatch(/\/projects\/gatra-tiket$/)
    expect(loading.value).toBe(false)
    expect(loaded.value).toBe(true)
    expect(error.value).toBeNull()
    expect(project.value.title).toBe('Gatra Tiket')
  })

  it('useProjectCount mengambil total sekali dan bisa di-reset', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: [], meta: { total: 6 } }))
    const { projectCount, loadProjectCount } = useProjectCount()

    await loadProjectCount()
    await loadProjectCount()

    expect(fetchMock).toHaveBeenCalledOnce()
    expect(projectCount.value).toBe(6)

    resetProjectCount()
    expect(projectCount.value).toBeNull()
  })
})
