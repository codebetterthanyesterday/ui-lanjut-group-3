import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError, apiFetch } from '@/composables/useApi'
import MemberProjectsView from '../MemberProjectsView.vue'
import MemberProjectView from '../MemberProjectView.vue'

vi.mock('@/composables/useApi', async (original) => ({ ...(await original()), apiFetch: vi.fn() }))
const toast = vi.hoisted(() => vi.fn())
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
const button = (wrapper, text) => wrapper.findAll('button').find((b) => b.text() === text)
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
    .find((b) => b.text() === text)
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

describe('editor proyek ketua', () => {
  it('membuat draf dengan judul saja lalu tetap di editor', async () => {
    api({ 'POST /member/team-projects': { data: project({ body: null }) } })
    const { wrapper, router } = await render('/member/projects/new')
    await field(wrapper, 'Judul proyek').setValue('Pantau')
    await field(wrapper, 'Kontribusi saya').setValue('QA')
    await press(wrapper, 'Simpan')
    expect(writes[0].body).toMatchObject({ title: 'Pantau', contribution: 'QA' })
    expect(router.currentRoute.value.params.id).toBe('7')
    expect(button(wrapper, 'Simpan').attributes('disabled')).toBeDefined()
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
    expect(button(wrapper, 'Ajukan').attributes('disabled')).toBeDefined()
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
    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.find('iframe').attributes('src')).toBe('/member/projects/7/frame')
    expect(button(wrapper, 'Ajukan')).toBeUndefined()
  })
})
