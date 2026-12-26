import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { routes } from '@/router/routes'
import { setAuthToken } from '@/composables/useApi'
import { useToast } from '@/composables/useToast'
import { PAGES } from '@/content'
import PageEditorView from '../PageEditorView.vue'
import PageListView from '../PageListView.vue'

/** Date -> nilai <input type="datetime-local"> dalam zona waktu lokal. */
const toLocal = (date) => {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const record = (key, extra = {}) => ({
  key,
  draft: null,
  published: {},
  has_draft: false,
  published_at: null,
  updated_at: null,
  updated_by: null,
  ...extra,
})

let fetchMock
let calls

function route(handler) {
  fetchMock.mockImplementation(async (url, options = {}) => {
    const path = String(url).replace(/^.*\/api/, '')
    const body = options.body ? JSON.parse(options.body) : null
    calls.push({ path, method: options.method ?? 'GET', body })
    if (path.startsWith('/members')) return json(200, { data: [] })
    return handler(path, options.method ?? 'GET', body)
  })
}

async function mountView(component, path, props = {}) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push(path)
  await router.isReady()
  const wrapper = mount(component, {
    props,
    global: { plugins: [router] },
    attachTo: document.body,
  })
  await flushPromises()
  return { wrapper, router }
}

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

describe('PageEditorView', () => {
  it.each(PAGES.map((page) => [page.key, page]))(
    'membangkitkan form %s dari skema: satu fieldset per seksi',
    async (key, page) => {
      route(() => json(200, { data: record(key) }))
      const { wrapper } = await mountView(PageEditorView, `/admin/pages/${key}`, { pageKey: key })

      expect(wrapper.find('h1').text()).toBe(page.label)
      const legends = wrapper.findAll('.fields').map((legend) => legend.attributes('aria-label'))
      for (const section of Object.values(page.sections)) expect(legends).toContain(section.label)
      for (const [name, section] of Object.entries(page.sections)) {
        for (const field of Object.keys(section.fields)) {
          expect(wrapper.find(`[data-path="${name}.${field}"]`).exists()).toBe(true)
        }
      }
      wrapper.unmount()
    },
  )

  it('mengisi form dari draf dan menyimpan hanya isian yang berbeda dari bawaan', async () => {
    route((path, method, body) => {
      if (method === 'PUT') {
        return json(200, { data: record('home', { draft: body.content, has_draft: true }) })
      }
      return json(200, { data: record('home', { draft: { hero: { title_lead: 'Halo' } } }) })
    })
    const { wrapper } = await mountView(PageEditorView, '/admin/pages/home', { pageKey: 'home' })

    const lead = wrapper.find('[data-path="hero.title_lead"] input')
    expect(lead.element.value).toBe('Halo')
    const save = wrapper.find('button[type="submit"]')
    expect(save.attributes('aria-disabled')).toBeDefined()

    await wrapper.find('[data-path="hero.lede"] textarea').setValue('Pembuka baru')
    expect(wrapper.text()).toContain('Belum disimpan')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    const put = calls.find((call) => call.method === 'PUT')
    expect(put.path).toBe('/admin/pages/home')
    expect(put.body).toEqual({ content: { hero: { title_lead: 'Halo', lede: 'Pembuka baru' } } })
    expect(useToast().toasts.value[0].text).toContain('Draf disimpan')
    expect(wrapper.text()).toContain('Ada draf belum terbit')
  })

  it('galat 422 tampil di bawah isian yang bersangkutan', async () => {
    route((path, method) => {
      if (method === 'PUT') {
        return json(422, {
          message: 'Data tidak valid.',
          errors: { 'hero.title_lead': ['Judul awal maksimal 24 karakter.'] },
        })
      }
      return json(200, { data: record('home') })
    })
    const { wrapper } = await mountView(PageEditorView, '/admin/pages/home', { pageKey: 'home' })

    await wrapper.find('[data-path="hero.title_lead"] input').setValue('x'.repeat(30))
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.find('[data-path="hero.title_lead"]').text()).toContain(
      'Judul awal maksimal 24 karakter.',
    )
    expect(wrapper.text()).toContain('1 isian perlu diperbaiki.')
    expect(useToast().toasts.value[0].bad).toBe(true)
  })

  it('Terbitkan menyimpan perubahan dulu lalu menerbitkan setelah konfirmasi', async () => {
    let item = record('home')
    route((path, method, body) => {
      if (method === 'PUT') item = record('home', { draft: body.content, has_draft: true })
      if (method === 'POST') {
        item = record('home', { published: item.draft, published_at: '2026-12-09T07:00:00Z' })
      }
      return json(200, { data: item })
    })
    const { wrapper } = await mountView(PageEditorView, '/admin/pages/home', { pageKey: 'home' })

    const publish = () =>
      wrapper
        .findAll('button')
        .find((b) => b.find('.lbl').exists() && b.find('.lbl').text() === 'Terbitkan')
    expect(publish().attributes('aria-disabled')).toBeDefined()
    await wrapper.find('[data-path="hero.lede"] textarea').setValue('Terbit baru')
    await publish().trigger('click')
    expect(calls.some((call) => call.method === 'POST')).toBe(false)
    await document.querySelector('.confirm-publish').click()
    await flushPromises()

    expect(calls.filter((c) => c.method !== 'GET').map((c) => `${c.method} ${c.path}`)).toEqual([
      'PUT /admin/pages/home',
      'POST /admin/pages/home/publish',
    ])
    expect(useToast().toasts.value.at(-1).text).toContain('Beranda diterbitkan')
    expect(wrapper.find('.editor-bar').text()).toContain('Terbit')
  })

  it('Terbitkan yang ditekan menampilkan proses dari simpan sampai terbit, isian terkunci', async () => {
    const pending = []
    fetch.mockImplementation((url, { method = 'GET' } = {}) =>
      method === 'GET'
        ? Promise.resolve(json(200, { data: record('home') }))
        : new Promise((resolve) => pending.push([method, resolve])),
    )
    const { wrapper } = await mountView(PageEditorView, '/admin/pages/home', { pageKey: 'home' })
    const button = (label) =>
      wrapper.findAll('.editor-bar .btn').find((item) => item.find('.lbl').text().startsWith(label))
    await wrapper.find('[data-path="hero.lede"] textarea').setValue('Terbit baru')
    await button('Terbitkan').trigger('click')
    document.querySelector('.confirm-publish').click()
    await flushPromises()

    expect(pending.map(([method]) => method)).toEqual(['PUT'])
    expect(button('Terbitkan').attributes('aria-busy')).toBe('true')
    expect(button('Simpan draf').attributes('aria-busy')).toBeUndefined()
    expect(wrapper.find('.form-lock').element.disabled).toBe(true)

    pending[0][1](json(500, {}))
    await flushPromises()
    expect(pending).toHaveLength(1)
    expect(button('Terbitkan').attributes('aria-busy')).toBeUndefined()
    // Galat server bukan salah isian, jadi pesannya tidak menyuruh memeriksa isian.
    expect(useToast().toasts.value.at(-1).text).not.toContain('Periksa kembali isian')
  })

  it('Buang draf menghapus draf dan mengembalikan isian ke versi terbit', async () => {
    route((path, method) => {
      if (method === 'DELETE') return new Response(null, { status: 204 })
      return json(200, {
        data: record('home', {
          draft: { hero: { lede: 'Draf' } },
          published: { hero: { lede: 'Terbit' } },
          has_draft: true,
        }),
      })
    })
    const { wrapper } = await mountView(PageEditorView, '/admin/pages/home', { pageKey: 'home' })
    const lede = wrapper.find('[data-path="hero.lede"] textarea')
    expect(lede.element.value).toBe('Draf')

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Buang draf')
      .trigger('click')
    await document.querySelector('.confirm-discard').click()
    await flushPromises()

    expect(calls.at(-1)).toMatchObject({ method: 'DELETE', path: '/admin/pages/home/draft' })
    expect(lede.element.value).toBe('Terbit')
    expect(wrapper.findAll('button').some((b) => b.text() === 'Buang draf')).toBe(false)
  })

  describe('riwayat revisi (E9-15)', () => {
    const REVISIONS = [
      {
        id: 7,
        content: { hero: { lede: 'Terbit' } },
        published_at: '2026-12-09T07:00:00Z',
        published_by: 'Admin',
      },
      {
        id: 3,
        content: { hero: { lede: 'Versi lama' } },
        published_at: '2026-12-08T02:00:00Z',
        published_by: null,
      },
    ]

    function routeRevisions({ draft = null } = {}) {
      let item = record('home', {
        draft,
        has_draft: draft !== null,
        published: { hero: { lede: 'Terbit' } },
        published_at: '2026-12-09T07:00:00Z',
      })
      route((path, method, body) => {
        if (path.endsWith('/revisions')) return json(200, { data: REVISIONS })
        if (path.endsWith('/restore')) {
          const id = Number(path.split('/').at(-2))
          const rev = REVISIONS.find((r) => r.id === id)
          item = { ...item, draft: rev.content, has_draft: true }
        }
        if (method === 'PUT') item = { ...item, draft: body.content, has_draft: true }
        if (method === 'DELETE') {
          item = { ...item, draft: null, has_draft: false }
          return new Response(null, { status: 204 })
        }
        return json(200, { data: item })
      })
    }

    const openHistory = async (wrapper) => {
      await wrapper.find('.open-history').trigger('click')
      await flushPromises()
    }
    const restoreButton = (wrapper, n) =>
      wrapper.find(`button[aria-label="Pulihkan revisi ${n} ke draf"]`)

    it('menampilkan daftar revisi dengan waktu, penerbit, dan tanda versi terbit', async () => {
      routeRevisions()
      const { wrapper } = await mountView(PageEditorView, '/admin/pages/home', { pageKey: 'home' })
      await openHistory(wrapper)

      const items = wrapper.findAll('.list li')
      expect(calls.some((c) => c.path === '/admin/pages/home/revisions')).toBe(true)
      expect(items).toHaveLength(2)
      expect(items[0].text()).toContain('Revisi 2')
      expect(items[0].text()).toContain('Sedang terbit')
      expect(items[0].text()).toContain('oleh Admin')
      expect(items[1].text()).not.toContain('Sedang terbit')
      expect(items[1].text()).toContain('admin yang sudah dihapus')
    })

    it('Pulihkan mengisi draf dari revisi, lalu Urungkan membuang draf bila sebelumnya tidak ada', async () => {
      routeRevisions()
      const { wrapper } = await mountView(PageEditorView, '/admin/pages/home', { pageKey: 'home' })
      const lede = () => wrapper.find('[data-path="hero.lede"] textarea').element.value
      await openHistory(wrapper)
      await restoreButton(wrapper, 1).trigger('click')
      await flushPromises()

      expect(calls.at(-1)).toMatchObject({
        method: 'POST',
        path: '/admin/pages/home/revisions/3/restore',
      })
      expect(lede()).toBe('Versi lama')
      expect(wrapper.find('.list').exists()).toBe(false)
      const toast = useToast().toasts.value.at(-1)
      expect(toast.text).toContain('dipulihkan ke draf')
      expect(toast.action.label).toBe('Urungkan')

      await toast.action.onClick()
      await flushPromises()
      expect(calls.at(-1)).toMatchObject({ method: 'DELETE', path: '/admin/pages/home/draft' })
      expect(lede()).toBe('Terbit')
      expect(useToast().toasts.value.at(-1).text).toContain('Pemulihan diurungkan')
    })

    it('Urungkan mengembalikan draf yang ada sebelum pemulihan', async () => {
      routeRevisions({ draft: { hero: { lede: 'Draf saya' } } })
      const { wrapper } = await mountView(PageEditorView, '/admin/pages/home', { pageKey: 'home' })
      await openHistory(wrapper)
      await restoreButton(wrapper, 1).trigger('click')
      await flushPromises()

      await useToast().toasts.value.at(-1).action.onClick()
      await flushPromises()
      expect(calls.at(-1)).toMatchObject({
        method: 'PUT',
        path: '/admin/pages/home',
        body: { content: { hero: { lede: 'Draf saya' } } },
      })
      expect(wrapper.find('[data-path="hero.lede"] textarea').element.value).toBe('Draf saya')
    })

    it('toast Urungkan tampil 6 detik', async () => {
      vi.useFakeTimers()
      try {
        routeRevisions()
        const { wrapper } = await mountView(PageEditorView, '/admin/pages/home', {
          pageKey: 'home',
        })
        await openHistory(wrapper)
        await restoreButton(wrapper, 1).trigger('click')
        await flushPromises()
        const id = useToast().toasts.value.at(-1).id
        const visible = () => useToast().toasts.value.some((t) => t.id === id)

        vi.advanceTimersByTime(5900)
        expect(visible()).toBe(true)
        vi.advanceTimersByTime(200)
        expect(visible()).toBe(false)
      } finally {
        vi.useRealTimers()
      }
    })

    it('meminta konfirmasi bila ada perubahan yang belum disimpan', async () => {
      routeRevisions()
      const { wrapper } = await mountView(PageEditorView, '/admin/pages/home', { pageKey: 'home' })
      await wrapper.find('[data-path="hero.lede"] textarea').setValue('Belum disimpan')
      await openHistory(wrapper)
      await restoreButton(wrapper, 1).trigger('click')
      await flushPromises()

      expect(calls.some((c) => c.path.endsWith('/restore'))).toBe(false)
      expect(document.body.textContent).toContain('Pulihkan revisi ini?')
      await document.querySelector('.confirm-restore').click()
      await flushPromises()
      expect(calls.at(-1).path).toBe('/admin/pages/home/revisions/3/restore')
      expect(wrapper.find('[data-path="hero.lede"] textarea').element.value).toBe('Versi lama')
    })

    it('Bandingkan: Pulihkan isian ini mengubah form tanpa menyimpan, lalu Urungkan', async () => {
      routeRevisions()
      const { wrapper } = await mountView(PageEditorView, '/admin/pages/home', { pageKey: 'home' })
      const lede = () => wrapper.find('[data-path="hero.lede"] textarea').element.value
      await openHistory(wrapper)
      await wrapper
        .find('button[aria-label="Bandingkan revisi 1 dengan draf sekarang"]')
        .trigger('click')

      const rows = wrapper.findAll('.diffs li')
      expect(rows).toHaveLength(1)
      expect(rows[0].attributes('data-path')).toBe('hero.lede')
      const before = calls.length
      await rows[0].find('.restore-field').trigger('click')
      await flushPromises()

      expect(lede()).toBe('Versi lama')
      expect(calls).toHaveLength(before) // tidak ada permintaan simpan
      expect(wrapper.text()).toContain('Belum disimpan')
      expect(wrapper.text()).toContain('Tidak ada perbedaan')
      const toast = useToast().toasts.value.at(-1)
      expect(toast.text).toBe(
        'Isian “Kalimat pembuka” dipulihkan dari revisi. Simpan draf untuk menyimpannya.',
      )
      expect(toast.action.label).toBe('Urungkan')

      toast.action.onClick()
      await flushPromises()
      expect(lede()).toBe('Terbit')
      expect(wrapper.text()).not.toContain('Belum disimpan')
      expect(wrapper.findAll('.diffs li')).toHaveLength(1)
    })

    it('Bandingkan: Susunan seksi bisa dipulihkan sendiri', async () => {
      REVISIONS.push({
        id: 1,
        content: { layout: { order: ['stack', 'members'], hidden: ['featured'] } },
        published_at: '2026-12-01T02:00:00Z',
        published_by: 'Admin',
      })
      try {
        routeRevisions()
        const { wrapper } = await mountView(PageEditorView, '/admin/pages/home', {
          pageKey: 'home',
        })
        await openHistory(wrapper)
        await wrapper
          .find('button[aria-label="Bandingkan revisi 1 dengan draf sekarang"]')
          .trigger('click')
        const row = wrapper.find('.diffs li[data-path="layout"]')
        expect(row.find('.before p').text()).toContain('Teknologi berjalan, Pita anggota')
        await row.find('.restore-field').trigger('click')
        await flushPromises()

        expect(wrapper.find('.diffs li[data-path="layout"]').exists()).toBe(false)
        expect(wrapper.text()).toContain('Belum disimpan')
      } finally {
        REVISIONS.pop()
      }
    })

    it('riwayat kosong menampilkan keadaan kosong', async () => {
      route((path) =>
        path.endsWith('/revisions') ? json(200, { data: [] }) : json(200, { data: record('home') }),
      )
      const { wrapper } = await mountView(PageEditorView, '/admin/pages/home', { pageKey: 'home' })
      await openHistory(wrapper)
      expect(wrapper.text()).toContain('Belum ada revisi')
    })
  })

  describe('jadwal terbit (E9-21)', () => {
    const AT = '2026-12-11T02:00:00.000Z'

    function routeSchedule({ draft = { hero: { lede: 'Draf' } }, scheduled = null } = {}) {
      let item = record('home', {
        draft,
        has_draft: draft !== null,
        scheduled_at: scheduled,
        published: { hero: { lede: 'Terbit' } },
        published_at: '2026-12-09T07:00:00Z',
      })
      route((path, method, body) => {
        if (method === 'PUT') item = { ...item, draft: body.content, has_draft: true }
        if (path.endsWith('/schedule') && method === 'POST')
          item = { ...item, scheduled_at: body.publish_at, scheduled_by: 'Admin' }
        if (path.endsWith('/schedule') && method === 'DELETE')
          item = { ...item, scheduled_at: null, scheduled_by: null }
        return json(200, { data: item })
      })
    }

    const modalInput = () => document.querySelector('#schedule-at')
    const setInput = async (value) => {
      const input = modalInput()
      input.value = value
      input.dispatchEvent(new Event('input'))
      await flushPromises()
    }

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-12-10T02:00:00Z'))
    })
    afterEach(() => vi.useRealTimers())

    it('Jadwalkan: pilih waktu, simpan perubahan dulu, lalu status Terjadwal dan catatan terbit otomatis', async () => {
      routeSchedule()
      const { wrapper } = await mountView(PageEditorView, '/admin/pages/home', { pageKey: 'home' })
      await wrapper.find('[data-path="hero.lede"] textarea').setValue('Belum disimpan')
      await wrapper.find('.open-schedule').trigger('click')
      await flushPromises()

      expect(document.body.textContent).toContain('Jadwalkan Beranda')
      expect(modalInput().min).toBe(toLocal(new Date('2026-12-10T02:01:00Z')))
      await setInput(toLocal(new Date(AT)))
      expect(document.querySelector('#schedule-preview').textContent).toContain('Desember 2026')

      document.querySelector('.confirm-schedule').click()
      await flushPromises()
      expect(calls.filter((c) => c.method !== 'GET').map((c) => `${c.method} ${c.path}`)).toEqual([
        'PUT /admin/pages/home',
        'POST /admin/pages/home/schedule',
      ])
      expect(calls.at(-1).body).toEqual({ publish_at: AT })
      expect(wrapper.find('.editor-bar').text()).toContain('Terjadwal')
      expect(wrapper.find('.scheduled').text()).toContain('Terbit otomatis')
      expect(wrapper.find('.open-schedule').text()).toBe('Ubah jadwal')
      expect(useToast().toasts.value.at(-1).text).toContain('Beranda dijadwalkan terbit')
    })

    it('waktu yang sudah lewat ditolak sebelum dikirim', async () => {
      routeSchedule()
      const { wrapper } = await mountView(PageEditorView, '/admin/pages/home', { pageKey: 'home' })
      await wrapper.find('.open-schedule').trigger('click')
      await flushPromises()
      await setInput(toLocal(new Date('2026-12-10T01:00:00Z')))

      expect(document.querySelector('#schedule-preview').textContent).toContain(
        'Waktu terbit harus setelah sekarang.',
      )
      // Tetap bisa ditekan: fokus pindah ke isian yang perlu diperbaiki, tidak ada yang dikirim.
      document.querySelector('.confirm-schedule').click()
      await flushPromises()
      expect(document.activeElement.id).toBe('schedule-at')
      expect(calls.some((c) => c.path.endsWith('/schedule'))).toBe(false)
    })

    it('Jadwalkan nonaktif bila tidak ada draf maupun perubahan', async () => {
      routeSchedule({ draft: null })
      const { wrapper } = await mountView(PageEditorView, '/admin/pages/home', { pageKey: 'home' })
      expect(wrapper.find('.open-schedule').attributes('aria-disabled')).toBeDefined()
    })

    it('Batalkan jadwal menghapus jadwal; status kembali Ada draf', async () => {
      routeSchedule({ scheduled: '2026-12-11T09:00:00+07:00' })
      const { wrapper } = await mountView(PageEditorView, '/admin/pages/home', { pageKey: 'home' })
      expect(wrapper.find('.editor-bar').text()).toContain('Terjadwal')

      await wrapper.find('.cancel-schedule').trigger('click')
      await flushPromises()
      expect(calls.at(-1)).toMatchObject({ method: 'DELETE', path: '/admin/pages/home/schedule' })
      expect(wrapper.find('.scheduled').exists()).toBe(false)
      expect(wrapper.find('.editor-bar').text()).toContain('Ada draf belum terbit')
      expect(useToast().toasts.value.at(-1).text).toBe(
        'Jadwal terbit dibatalkan. Draf tetap tersimpan.',
      )
    })
  })

  describe('klik-untuk-ubah (E9-19)', () => {
    beforeEach(() => {
      vi.stubGlobal(
        'ResizeObserver',
        class {
          observe() {}
          disconnect() {}
        },
      )
    })

    async function openPreview(wrapper) {
      await wrapper.find('.open-preview').trigger('click')
      return wrapper.findComponent({ name: 'PagePreview' })
    }

    it('teks halaman ini: isiannya difokuskan dan disorot', async () => {
      route(() => json(200, { data: record('home') }))
      const { wrapper } = await mountView(PageEditorView, '/admin/pages/home', { pageKey: 'home' })
      Element.prototype.scrollIntoView = vi.fn()
      const preview = await openPreview(wrapper)
      preview.vm.$emit('focus-field', {
        key: 'home',
        path: 'hero.lede',
      })
      await flushPromises()

      const box = wrapper.find('[data-path="hero.lede"]')
      expect(document.activeElement).toBe(box.find('textarea').element)
      expect(box.classes()).toContain('flash')
      await vi.waitFor(() => expect(Element.prototype.scrollIntoView).toHaveBeenCalled())
    })

    it('jalur di dalam isian menu memfokuskan isian induknya', async () => {
      route(() => json(200, { data: record('global') }))
      const { wrapper } = await mountView(PageEditorView, '/admin/pages/global', {
        pageKey: 'global',
      })
      Element.prototype.scrollIntoView = vi.fn()
      const preview = await openPreview(wrapper)
      preview.vm.$emit('focus-field', {
        key: 'global',
        path: 'nav.header.1.label',
      })
      await flushPromises()
      expect(wrapper.find('[data-path="nav.header"]').classes()).toContain('flash')
    })

    it('teks milik halaman lain ditawarkan untuk dibuka di editornya', async () => {
      route((path) => json(200, { data: record(path.split('/').pop()) }))
      const { wrapper, router } = await mountView(PageEditorView, '/admin/pages/home', {
        pageKey: 'home',
      })
      const preview = await openPreview(wrapper)
      preview.vm.$emit('focus-field', {
        key: 'global',
        path: 'footer.explore_title',
      })
      await flushPromises()

      const toast = useToast().toasts.value.at(-1)
      expect(toast.text).toBe('Teks ini diatur di halaman Global.')
      expect(toast.action.label).toBe('Buka Global')
      await toast.action.onClick()
      await flushPromises()
      expect(router.currentRoute.value.fullPath).toBe(
        '/admin/pages/global?field=footer.explore_title',
      )
    })

    it('dibuka dengan ?field= memfokuskan isian itu setelah konten dimuat', async () => {
      route(() => json(200, { data: record('global') }))
      Element.prototype.scrollIntoView = vi.fn()
      const { wrapper, router } = await mountView(
        PageEditorView,
        '/admin/pages/global?field=footer.explore_title',
        { pageKey: 'global' },
      )
      await flushPromises()
      expect(document.activeElement).toBe(
        wrapper.find('[data-path="footer.explore_title"] input').element,
      )
      expect(router.currentRoute.value.query).toEqual({})
    })
  })

  it('?field= menunggu editor huruf tipis selesai dimuat, tanpa status belum disimpan', async () => {
    route(() => json(200, { data: record('about') }))
    Element.prototype.scrollIntoView = vi.fn()
    const { wrapper } = await mountView(
      PageEditorView,
      '/admin/pages/about?field=intro.manifesto',
      { pageKey: 'about' },
    )
    const box = () => wrapper.find('[data-path="intro.manifesto"]')
    await vi.waitFor(() => {
      expect(box().find('[role=textbox]').exists()).toBe(true)
      expect(document.activeElement).toBe(box().find('[role=textbox]').element)
    })
    expect(box().classes()).toContain('flash')
    expect(wrapper.text()).not.toContain('Belum disimpan')
  })

  it('pencarian isian memfokuskan isian yang dipilih', async () => {
    route(() => json(200, { data: record('home') }))
    const { wrapper } = await mountView(PageEditorView, '/admin/pages/home', { pageKey: 'home' })
    Element.prototype.scrollIntoView = vi.fn()

    await wrapper.find('input[type="search"]').setValue('kalimat pembuka')
    await wrapper.find('input[type="search"]').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.find('[data-path="hero.lede"] textarea').element)
  })
})

describe('PageListView', () => {
  it('menampilkan semua halaman dengan status Bawaan, Terbit, Ada draf, atau Terjadwal', async () => {
    route(() =>
      json(200, {
        data: [
          record('home', {
            has_draft: true,
            updated_at: '2026-12-09T03:00:00Z',
            updated_by: 'Fathin',
          }),
          record('about', { published_at: '2026-12-08T03:00:00Z' }),
          record('team', {
            has_draft: true,
            scheduled_at: '2026-12-11T02:00:00Z',
          }),
        ],
      }),
    )
    const { wrapper } = await mountView(PageListView, '/admin/pages')
    const cards = wrapper.findAll('.card')
    expect(cards).toHaveLength(PAGES.length)

    const byLabel = Object.fromEntries(
      cards.map((card) => [card.find('.line-text b').text(), card]),
    )
    expect(byLabel['Beranda'].text()).toContain('Ada draf belum terbit')
    expect(byLabel['Beranda'].text()).toContain('Fathin')
    expect(byLabel['Tentang'].text()).toContain('Terbit')
    expect(byLabel['Kontak'].text()).toContain('Bawaan')
    expect(byLabel['Tim'].text()).toContain('Terjadwal')
    expect(byLabel['Tim'].find('.when').text()).toMatch(/^Terbit \d+ Des 2026/)
    expect(byLabel['Beranda'].attributes('href')).toBe('/admin/pages/home')
  })
})
