import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { useMembers, useMember } from '../useMembers'
import { setAuthToken } from '../useApi'
import { forgetPageHints } from '@/router/transition'

function jsonResponse(status, body) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const SAMPLE_MEMBERS = [
  {
    id: 1,
    slug: 'fathin',
    name: 'Fathin Abrar Athaullah',
    role: 'Fullstack Developer',
    role_key: 'fullstack',
    bio: 'Menyambungkan Vue dan Laravel.',
    city: 'Bandung',
    tone: 'lime',
    available: true,
    sort_order: 0,
    project_count: 3,
    skills: [
      { name: 'Vue.js', level: 88 },
      { name: 'Laravel', level: 82 },
    ],
  },
  {
    id: 2,
    slug: 'yudi',
    name: 'Yudi Pratama',
    role: 'UI/UX Designer',
    role_key: 'uiux',
    bio: 'Merancang tampilan yang jelas.',
    city: 'Bandung',
    tone: 'blue',
    available: true,
    sort_order: 1,
    project_count: 2,
    skills: [{ name: 'Figma', level: 85 }],
  },
  {
    id: 3,
    slug: 'deopatria',
    name: 'Deopatria',
    role: 'Frontend Developer',
    role_key: 'frontend',
    bio: 'Membuat form yang nyaman.',
    city: 'Yogyakarta',
    tone: 'sage',
    available: false,
    sort_order: 2,
    project_count: 1,
    skills: [{ name: 'Vue.js', level: 78 }],
  },
]

let fetchMock

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  setAuthToken('token-admin')
  forgetPageHints()
})

afterEach(() => {
  setAuthToken(null)
  vi.unstubAllGlobals()
})

describe('useMembers: state awal & pengambilan data', () => {
  it('berbagi daftar dalam satu aplikasi tanpa berbagi filter antar halaman', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: SAMPLE_MEMBERS }))
    let layout
    let team
    const wrapper = mount(defineComponent({
      setup() {
        layout = useMembers()
        team = useMembers()
        return () => h('div')
      },
    }))

    await Promise.all([layout.fetchMembers(), team.fetchMembers()])
    expect(team.members.value).toHaveLength(3)
    expect(team.loaded.value).toBe(true)
    team.search.value = 'Fathin'
    expect(team.filteredMembers.value).toHaveLength(1)
    expect(layout.filteredMembers.value).toHaveLength(3)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('memisahkan daftar admin dari publik dan mengosongkan admin saat sesi berubah', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: [SAMPLE_MEMBERS[0]] }))
      .mockResolvedValueOnce(jsonResponse(200, { data: SAMPLE_MEMBERS }))
    let publicPage
    let adminPage
    const wrapper = mount(defineComponent({
      setup() {
        publicPage = useMembers()
        adminPage = useMembers()
        return () => h('div')
      },
    }))

    await publicPage.fetchMembers()
    await adminPage.fetchAdminMembers()
    expect(publicPage.members.value).toHaveLength(1)
    expect(adminPage.members.value).toHaveLength(3)

    setAuthToken('token-admin-lain')
    expect(adminPage.members.value).toEqual([])
    expect(adminPage.loaded.value).toBe(false)
    expect(publicPage.members.value).toHaveLength(1)
    wrapper.unmount()
  })

  it('state awal kosong, belum loaded, tanpa error', () => {
    const store = useMembers()

    expect(store.members.value).toEqual([])
    expect(store.currentMember.value).toBeNull()
    expect(store.loading.value).toBe(false)
    expect(store.loaded.value).toBe(false)
    expect(store.error.value).toBeNull()
    expect(store.saving.value).toBe(false)
    expect(store.saveError.value).toBeNull()
    expect(store.fieldErrors.value).toEqual({})
  })

  it('fetchMembers memuat anggota publik dan mengatur loading & loaded', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: SAMPLE_MEMBERS }))
    const store = useMembers()

    const pending = store.fetchMembers()
    expect(store.loading.value).toBe(true)
    await pending

    expect(store.loading.value).toBe(false)
    expect(store.loaded.value).toBe(true)
    expect(store.error.value).toBeNull()
    expect(store.members.value).toHaveLength(3)
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/members$/)
  })

  it('fetchMembers menyimpan error saat API gagal lalu bersih saat coba lagi berhasil', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(500, { message: 'Server error' }))
      .mockResolvedValueOnce(jsonResponse(200, { data: [SAMPLE_MEMBERS[0]] }))
    const store = useMembers()

    await store.fetchMembers()
    expect(store.loaded.value).toBe(false)
    expect(store.error.value.status).toBe(500)
    expect(store.members.value).toEqual([])

    await store.fetchMembers()
    expect(store.loaded.value).toBe(true)
    expect(store.error.value).toBeNull()
    expect(store.members.value).toHaveLength(1)
  })

  it('fetchAdminMembers dan fetchAdminMember memanggil endpoint admin', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: SAMPLE_MEMBERS }))
      .mockResolvedValueOnce(jsonResponse(200, { data: SAMPLE_MEMBERS[2] }))
    const store = useMembers()

    await store.fetchAdminMembers()
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/admin\/members$/)
    expect(store.members.value).toHaveLength(3)

    await store.fetchAdminMember(3)
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/admin\/members\/3$/)
    expect(store.currentMember.value.slug).toBe('deopatria')
  })
})

describe('useMembers: computed tersedia, filter & pengurutan', () => {
  it('menghitung availableMembers, availableCount, dan roles', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: SAMPLE_MEMBERS }))
    const store = useMembers()
    await store.fetchMembers()

    expect(store.availableMembers.value.map((m) => m.id)).toEqual([1, 2])
    expect(store.availableCount.value).toBe(2)
    expect(store.roles.value).toEqual([
      { key: 'frontend', label: 'Frontend', count: 1 },
      { key: 'uiux', label: 'UI/UX', count: 1 },
      { key: 'fullstack', label: 'Fullstack', count: 1 },
    ])
  })

  it('menyaring berdasarkan search (nama/skill/kota), roleKey, dan ketersediaan', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: SAMPLE_MEMBERS }))
    const store = useMembers()
    await store.fetchMembers()

    store.search.value = 'vue.js'
    expect(store.filteredMembers.value.map((m) => m.id)).toEqual([1, 3])

    store.availableOnly.value = true
    expect(store.filteredMembers.value.map((m) => m.id)).toEqual([1])

    store.resetFilters()
    expect(store.filteredMembers.value).toHaveLength(3)

    store.roleKey.value = 'uiux'
    expect(store.filteredMembers.value.map((m) => m.id)).toEqual([2])

    store.roleKey.value = 'all'
    store.availability.value = 'busy'
    expect(store.filteredMembers.value.map((m) => m.id)).toEqual([3])
  })

  it('mengurutkan anggota sesuai sortBy tanpa memutasi members asli', async () => {
    const unordered = [SAMPLE_MEMBERS[2], SAMPLE_MEMBERS[0], SAMPLE_MEMBERS[1]]
    fetchMock.mockResolvedValue(jsonResponse(200, { data: unordered }))
    const store = useMembers()
    await store.fetchMembers()

    // Default 'order' memakai sort_order
    expect(store.sortedMembers.value.map((m) => m.id)).toEqual([1, 2, 3])

    store.sortBy.value = 'name-asc'
    expect(store.sortedMembers.value.map((m) => m.id)).toEqual([3, 1, 2])

    store.sortBy.value = 'name-desc'
    expect(store.sortedMembers.value.map((m) => m.id)).toEqual([2, 1, 3])

    store.sortBy.value = 'projects-desc'
    expect(store.sortedMembers.value.map((m) => m.id)).toEqual([1, 2, 3])

    store.sortBy.value = 'available-first'
    expect(store.sortedMembers.value.map((m) => m.id)).toEqual([1, 2, 3])

    expect(store.members.value.map((m) => m.id)).toEqual([3, 1, 2])
  })
})

describe('useMembers: CRUD admin & reorder', () => {
  it('createMember mengirim POST dan menambah anggota ke daftar', async () => {
    const created = { id: 10, slug: 'junhaikal', name: 'Junhaikal', available: true }
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: [SAMPLE_MEMBERS[0]] }))
      .mockResolvedValueOnce(jsonResponse(201, { data: created }))
    const store = useMembers()
    await store.fetchAdminMembers()

    const result = await store.createMember({ name: 'Junhaikal' })

    expect(result).toEqual(created)
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/admin\/members$/)
    expect(fetchMock.mock.calls[1][1].method).toBe('POST')
    expect(store.members.value).toHaveLength(2)
    expect(store.members.value[1]).toEqual(created)
  })

  it('createMember menangani validasi 422 ke fieldErrors', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: [SAMPLE_MEMBERS[0]] }))
      .mockResolvedValueOnce(
        jsonResponse(422, {
          message: 'Nama wajib diisi.',
          errors: { name: ['Nama wajib diisi.'] },
        }),
      )
    const store = useMembers()
    await store.fetchAdminMembers()

    const result = await store.createMember({ name: '' })

    expect(result).toBeNull()
    expect(store.saveError.value.status).toBe(422)
    expect(store.fieldErrors.value).toEqual({ name: 'Nama wajib diisi.' })
    expect(store.members.value).toHaveLength(1)
  })

  it('updateMember dan toggleAvailability memperbarui anggota di daftar', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: [SAMPLE_MEMBERS[0]] }))
      .mockResolvedValueOnce(
        jsonResponse(200, { data: { ...SAMPLE_MEMBERS[0], role: 'Tech Lead' } }),
      )
      .mockResolvedValueOnce(
        jsonResponse(200, { data: { ...SAMPLE_MEMBERS[0], role: 'Tech Lead', available: false } }),
      )
    const store = useMembers()
    await store.fetchAdminMembers()

    await store.updateMember(1, { role: 'Tech Lead' })
    expect(fetchMock.mock.calls[1][1].method).toBe('PUT')
    expect(store.members.value[0].role).toBe('Tech Lead')

    await store.toggleAvailability(1)
    expect(fetchMock.mock.calls[2][1].method).toBe('PATCH')
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({ is_available: false })
    expect(store.members.value[0].available).toBe(false)
  })

  it('deleteMember menghapus saat 204 dan mempertahankan saat gagal', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: SAMPLE_MEMBERS.slice(0, 2) }))
      .mockResolvedValueOnce(jsonResponse(500, { message: 'Gagal' }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    const store = useMembers()
    await store.fetchAdminMembers()

    const failed = await store.deleteMember(1)
    expect(failed).toBe(false)
    expect(store.saveError.value.status).toBe(500)
    expect(store.members.value).toHaveLength(2)

    const deleted = await store.deleteMember(1)
    expect(deleted).toBe(true)
    expect(store.saveError.value).toBeNull()
    expect(store.members.value.map((m) => m.id)).toEqual([2])
  })

  it('removeLocalMember dan restoreLocalMember mendukung pola Urungkan', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: SAMPLE_MEMBERS }))
    const store = useMembers()
    await store.fetchAdminMembers()

    const snapshot = store.removeLocalMember(2)
    expect(store.members.value.map((m) => m.id)).toEqual([1, 3])

    store.restoreLocalMember(snapshot.member, snapshot.index)
    expect(store.members.value.map((m) => m.id)).toEqual([1, 2, 3])
  })

  it('reorderMembers mengirim PATCH /admin/members/reorder dan memperbarui urutan', async () => {
    const reordered = [SAMPLE_MEMBERS[2], SAMPLE_MEMBERS[0], SAMPLE_MEMBERS[1]]
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: SAMPLE_MEMBERS }))
      .mockResolvedValueOnce(jsonResponse(200, { data: reordered }))
    const store = useMembers()
    await store.fetchAdminMembers()

    const res = await store.reorderMembers([3, 1, 2])

    expect(fetchMock.mock.calls[1][0]).toMatch(/\/admin\/members\/reorder$/)
    expect(fetchMock.mock.calls[1][1].method).toBe('PATCH')
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ ids: [3, 1, 2] })
    expect(res).toEqual(reordered)
    expect(store.members.value.map((m) => m.id)).toEqual([3, 1, 2])
  })
})

describe('useMember', () => {
  it('useMember memuat detail anggota berdasarkan slug', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: SAMPLE_MEMBERS[0] }))
    const { member, loading, loaded, error, fetchMember } = useMember()

    await fetchMember('fathin')

    expect(fetchMock.mock.calls[0][0]).toMatch(/\/members\/fathin$/)
    expect(loading.value).toBe(false)
    expect(loaded.value).toBe(true)
    expect(error.value).toBeNull()
    expect(member.value.name).toBe('Fathin Abrar Athaullah')
  })
})
