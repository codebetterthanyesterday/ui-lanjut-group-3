import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError, apiFetch } from '@/composables/useApi'
import MemberProjectsView from '../MemberProjectsView.vue'
import MemberProjectView from '../MemberProjectView.vue'

vi.mock('@/composables/useApi', async (original) => ({ ...(await original()), apiFetch: vi.fn() }))
const toast = vi.hoisted(() => vi.fn())
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ user: { value: { member_id: 5 } } }) }))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ toast }) }))
enableAutoUnmount(afterEach)

const me = { id: 5, name: 'Dina', role: 'QA', tone: 'sage', contribution: 'QA', status: 'accepted' }
const project = (extra = {}) => ({
  id: 7,
  slug: 'pantau',
  status: 'draft',
  published: false,
  title: 'Pantau',
  summary: 'Ringkas',
  body: 'Cerita',
  category_id: 1,
  category: 'Web App',
  year: 2026,
  client: null,
  tone: 'blue',
  highlights: null,
  stack: ['Vue'],
  cover: null,
  gallery: [],
  version: 3,
  draft_version: 2,
  has_changes: false,
  conflict: false,
  is_lead: true,
  my_status: 'accepted',
  lead: { id: 5, name: 'Dina' },
  review: null,
  members: [me],
  ...extra,
})

/** `routes`: { 'METHOD /jalur': jawaban | galat }. Permintaan tulis dicatat di `writes`. */
let writes
function api(routes) {
  writes = []
  apiFetch.mockImplementation(async (path, { method = 'GET', body } = {}) => {
    if (method !== 'GET') writes.push({ call: `${method} ${path}`, body })
    if (path === '/member/colleagues')
      return {
        data: [
          { id: 6, name: 'Eko' },
          { id: 8, name: 'Fani' },
        ],
      }
    if (path === '/member/categories') return { data: [{ id: 1, name: 'Web App' }] }
    const answer = routes[`${method} ${path}`]
    if (answer instanceof Error) throw answer
    return answer ?? null
  })
}

async function render(path) {
  const page = { template: '<div />' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/member/projects', name: 'my-projects', component: MemberProjectsView },
      {
        path: '/member/projects/:id(new|\\d+)',
        name: 'my-project',
        component: MemberProjectView,
        props: true,
      },
      { path: '/projects/:slug', name: 'project-detail', component: page },
    ],
  })
  await router.push(path)
  const wrapper = mount(
    { template: '<RouterView />' },
    { global: { plugins: [router], stubs: { teleport: true } } },
  )
  await flushPromises()
  return { wrapper, router }
}
// Alasan nonaktif ikut terbaca di teks tombol, jadi yang dicocokkan labelnya.
const labelOf = (b) => (b.find('.lbl').exists() ? b.find('.lbl') : b).text()
const button = (wrapper, text) => wrapper.findAll('button').find((b) => labelOf(b) === text)
const press = async (wrapper, text) => {
  await button(wrapper, text).trigger('click')
  await flushPromises()
}
const field = (wrapper, label) => {
  const target = wrapper.findAll('label').find((l) => l.text().startsWith(label))
  return wrapper.find(`#${target.attributes('for')}`)
}
const dialogPress = async (wrapper, text) => {
  await wrapper
    .findAll('[role=dialog] .btn')
    .find((b) => labelOf(b) === text)
    .trigger('click')
  await flushPromises()
}

beforeEach(() => toast.mockClear())

describe('daftar proyek anggota', () => {
  it('menampilkan semua status dan menyaringnya', async () => {
    api({
      'GET /member/team-projects': {
        data: [
          project(),
          project({ id: 8, title: 'Diajukan', review: { status: 'pending', kind: 'publish' } }),
          project({ id: 9, title: 'Tayang', status: 'published', is_lead: false }),
        ],
      },
      'GET /member/projects': { projects: [], proposals: [] },
    })
    const { wrapper } = await render('/member/projects')
    expect(wrapper.findAll('a.line')).toHaveLength(3)
    expect(wrapper.findAll('.chip').map((c) => c.text())).toEqual(['Draf', 'Ditinjau', 'Terbit'])
    expect(wrapper.text()).toContain('Kontributor · Web App · 2026')
    await wrapper
      .findAll('[role=tab]')
      .find((t) => t.text().startsWith('Ditinjau'))
      .trigger('click')
    expect(wrapper.findAll('a.line').map((a) => a.find('b').text())).toEqual(['Diajukan'])
  })
})

describe('tampilan di profil', () => {
  const shown = (id, extra = {}) => ({
    id,
    title: `Proyek ${id}`,
    contribution: 'UI',
    visible: true,
    personal_featured: false,
    personal_order: id,
    ...extra,
  })

  it('menjelaskan urutan yang tidak bisa digeser dan simpan yang belum ada perubahannya', async () => {
    api({
      'GET /member/team-projects': { data: [project()] },
      'GET /member/projects': {
        projects: [shown(1, { personal_featured: true }), shown(2), shown(3)],
        proposals: [],
      },
    })
    const { wrapper } = await render('/member/projects')
    const move = (row, text) =>
      wrapper
        .findAll('.project-head')
        [row].findAll('button')
        .find((b) => b.text().startsWith(text))
    expect(move(0, 'Naikkan').text()).toContain('Sudah di urutan pertama.')
    expect(move(1, 'Naikkan').text()).toContain('Proyek unggulan selalu tampil lebih dulu')
    expect(move(1, 'Turunkan').attributes('aria-disabled')).toBeUndefined()

    await wrapper.findAll('.project-head .line')[1].trigger('click')
    const save = () => button(wrapper, 'Simpan kontribusi')
    expect(save().attributes('aria-disabled')).toBe('true')
    await wrapper.find('form').trigger('submit')
    expect(writes).toHaveLength(0)

    await field(wrapper, 'Kontribusi saya').setValue('API')
    expect(save().attributes('aria-disabled')).toBeUndefined()
    await wrapper.find('form').trigger('submit')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(writes).toHaveLength(1)
    expect(save().text()).toContain('Belum ada perubahan untuk disimpan.')
  })
})

describe('editor proyek ketua', () => {
  it('membuat draf dengan judul saja lalu tetap di editor', async () => {
    api({ 'POST /member/team-projects': { data: project({ body: null }) } })
    const { wrapper, router } = await render('/member/projects/new')
    await field(wrapper, 'Judul proyek').setValue('Pantau')
    await field(wrapper, 'Kontribusi saya').setValue('QA')
    await press(wrapper, 'Simpan')
    expect(writes[0].body).toMatchObject({ title: 'Pantau', contribution: 'QA' })
    expect(router.currentRoute.value.params.id).toBe('7')
    expect(button(wrapper, 'Simpan').attributes('aria-disabled')).toBe('true')
    await press(wrapper, 'Ajukan')
    expect(toast).toHaveBeenLastCalledWith('Lengkapi dulu: Cerita proyek', { bad: true })
    expect(writes).toHaveLength(1)
  })

  it('menyimpan perubahan lalu mengajukan dengan versi terbaru', async () => {
    api({
      'GET /member/team-projects/7': { data: project() },
      'PUT /member/team-projects/7': { data: project({ title: 'Pantau Kota', version: 4 }) },
      'POST /member/team-projects/7/submission': {
        data: project({ version: 4, review: { status: 'pending', kind: 'publish' } }),
      },
    })
    const { wrapper } = await render('/member/projects/7')
    await field(wrapper, 'Judul proyek').setValue('Pantau Kota')
    await press(wrapper, 'Ajukan')
    await dialogPress(wrapper, 'Ajukan')
    expect(writes.map((w) => w.call)).toEqual([
      'PUT /member/team-projects/7',
      'POST /member/team-projects/7/submission',
    ])
    expect(writes[0].body).toMatchObject({ title: 'Pantau Kota', version: 3, draft_version: 2 })
    expect(writes[1].body).toEqual({ kind: 'publish', version: 4, draft_version: 2 })
    expect(wrapper.find('form').exists()).toBe(false)
    expect(button(wrapper, 'Tarik pengajuan')).toBeTruthy()
  })

  it('menampilkan catatan admin dan menahan isian saat server menolak karena versi basi', async () => {
    api({
      'GET /member/team-projects/7': {
        data: project({ review: { status: 'returned', kind: 'publish', note: 'Tambah hasil' } }),
      },
      'PUT /member/team-projects/7': new ApiError(409, 'x', {}, { message: 'Proyek berubah.' }),
    })
    const { wrapper } = await render('/member/projects/7')
    expect(wrapper.find('.returned').text()).toContain('Tambah hasil')
    await field(wrapper, 'Judul proyek').setValue('Baru')
    await press(wrapper, 'Simpan')
    expect(wrapper.find('[role=alert]').text()).toContain('Proyek berubah.')
    expect(field(wrapper, 'Judul proyek').element.value).toBe('Baru')
  })

  it('meminta keputusan saat admin mengubah versi terbit, lalu mengirim rebase', async () => {
    const published = { status: 'published', published: true, has_changes: true }
    api({
      'GET /member/team-projects/7': { data: project({ ...published, conflict: true }) },
      'PUT /member/team-projects/7': { data: project(published) },
    })
    const { wrapper } = await render('/member/projects/7')
    expect(button(wrapper, 'Ajukan').attributes('aria-disabled')).toBe('true')
    expect(button(wrapper, 'Ajukan').text()).toContain('Pilih dulu versi yang dipakai')
    await press(wrapper, 'Pakai perubahanku')
    await press(wrapper, 'Simpan')
    expect(writes[0].body.rebase).toBe(true)
    expect(wrapper.text()).not.toContain('Admin mengubah versi terbit')
  })

  it('kontributor hanya membaca', async () => {
    api({
      'GET /member/team-projects/7': {
        data: project({ is_lead: false, lead: { id: 9, name: 'Yudi' } }),
      },
    })
    const { wrapper } = await render('/member/projects/7')
    expect(wrapper.text()).toContain('dikelola Yudi')
    expect(wrapper.text()).not.toContain('Judul proyek')
    expect(wrapper.find('iframe').attributes('src')).toBe('/member/projects/7/frame')
    expect(button(wrapper, 'Ajukan')).toBeUndefined()
  })
})

describe('tim proyek', () => {
  const eko = { id: 6, name: 'Eko', role: 'API', tone: 'blue', contribution: 'API' }
  const menu = async (wrapper, text) => {
    await wrapper
      .findAll('.team button')
      .find((b) => b.text() === text)
      .trigger('click')
    await flushPromises()
  }

  it('ketua mengundang tanpa kehilangan isian yang belum disimpan', async () => {
    const invited = { ...eko, status: 'invited' }
    api({
      'GET /member/team-projects/7': { data: project() },
      'POST /member/team-projects/7/members': { data: project({ members: [me, invited] }) },
      'DELETE /member/team-projects/7/members/6': { data: project() },
    })
    const { wrapper } = await render('/member/projects/7')
    await field(wrapper, 'Judul proyek').setValue('Belum disimpan')
    await press(wrapper, 'Undang')
    expect(wrapper.text()).toContain('Pilih anggota yang diundang.')
    await field(wrapper, 'Undang anggota').setValue('6')
    await field(wrapper, 'Perannya di proyek').setValue(' API ')
    await field(wrapper, 'Perannya di proyek').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(writes).toEqual([
      {
        call: 'POST /member/team-projects/7/members',
        body: { member_id: 6, contribution: 'API' },
      },
    ])
    expect(wrapper.text()).toContain('Menunggu jawaban')
    expect(field(wrapper, 'Undang anggota').text()).not.toContain('Eko')
    expect(field(wrapper, 'Judul proyek').element.value).toBe('Belum disimpan')
    await menu(wrapper, 'Batalkan undangan')
    expect(wrapper.text()).not.toContain('Menunggu jawaban')
  })

  it('ketua menawarkan jabatan lalu membatalkannya', async () => {
    const members = [me, { ...eko, status: 'accepted' }]
    let next_lead = null
    api({ 'GET /member/team-projects/7': { data: project({ members }) } })
    const read = apiFetch.getMockImplementation()
    apiFetch.mockImplementation(async (path, options = {}) => {
      if (options.method !== 'PUT') return read(path, options)
      next_lead = options.body.member_id && { id: 6, name: 'Eko' }
      return { data: project({ members, next_lead }) }
    })
    const { wrapper } = await render('/member/projects/7')
    await menu(wrapper, 'Jadikan ketua')
    expect(next_lead).toBeNull()
    await dialogPress(wrapper, 'Tawarkan')
    expect(wrapper.text()).toContain('Ditawari jadi ketua')
    await menu(wrapper, 'Batalkan tawaran')
    expect(wrapper.text()).not.toContain('Ditawari jadi ketua')
  })

  const other = { is_lead: false, lead: { id: 9, name: 'Yudi' } }

  it('undangan diterima dengan peran yang dikoreksi', async () => {
    api({ 'GET /member/team-projects/7': { data: project({ ...other, my_status: 'invited' }) } })
    const { wrapper } = await render('/member/projects/7')
    expect(wrapper.text()).toContain('Yudi mengundangmu')
    expect(field(wrapper, 'Kontribusi saya').element.value).toBe('QA')
    await field(wrapper, 'Kontribusi saya').setValue('Pengujian')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(writes).toEqual([
      {
        call: 'POST /member/team-projects/7/membership',
        body: { accept: true, contribution: 'Pengujian' },
      },
    ])
  })

  it('menolak undangan dan keluar dari tim mengembalikan ke daftar', async () => {
    const empty = {
      'GET /member/team-projects': { data: [] },
      'GET /member/projects': { projects: [], proposals: [] },
    }
    api({
      ...empty,
      'GET /member/team-projects/7': { data: project({ ...other, my_status: 'invited' }) },
    })
    const first = await render('/member/projects/7')
    await press(first.wrapper, 'Tolak')
    expect(writes[0].body).toEqual({ accept: false })
    expect(first.router.currentRoute.value.name).toBe('my-projects')

    api({ ...empty, 'GET /member/team-projects/7': { data: project(other) } })
    const second = await render('/member/projects/7')
    await press(second.wrapper, 'Keluar dari proyek')
    expect(writes).toHaveLength(0)
    await dialogPress(second.wrapper, 'Keluar')
    expect(writes[0].call).toBe('DELETE /member/team-projects/7/membership')
    expect(second.router.currentRoute.value.name).toBe('my-projects')
  })

  it('menerima jabatan ketua membuka editor', async () => {
    const state = { data: project({ ...other, is_next_lead: true }) }
    api({ 'GET /member/team-projects/7': state })
    const { wrapper } = await render('/member/projects/7')
    expect(wrapper.text()).toContain('Yudi menawarimu jabatan ketua')
    state.data = project()
    await press(wrapper, 'Jadi ketua')
    expect(writes[0]).toEqual({
      call: 'POST /member/team-projects/7/transfer',
      body: { accept: true },
    })
    expect(field(wrapper, 'Judul proyek').element.value).toBe('Pantau')
    expect(field(wrapper, 'Kontribusi saya').element.value).toBe('QA')
  })
})
