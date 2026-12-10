// Composable editor CMS (E9-11, E9-12, E9-15, E9-21) diuji langsung tanpa komponen.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { usePageEditor } from '../usePageEditor'
import { usePageRevisions } from '../usePageRevisions'
import { resetPageContent, setPublishedContent, usePageContent } from '../usePageContent'
import { getDefaults } from '@/content'

const json = (status, body) =>
  new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

const record = (extra = {}) => ({
  key: 'home',
  draft: null,
  published: {},
  has_draft: false,
  published_at: null,
  ...extra,
})

let calls
let handler

beforeEach(() => {
  calls = []
  resetPageContent()
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url, options = {}) => {
      const path = String(url).replace(/^.*\/api/, '')
      const method = options.method ?? 'GET'
      const body = options.body ? JSON.parse(options.body) : null
      calls.push({ path, method, body })
      return handler(path, method, body)
    }),
  )
})

afterEach(() => vi.unstubAllGlobals())

const writes = () => calls.filter((c) => c.method !== 'GET').map((c) => `${c.method} ${c.path}`)

describe('usePageEditor', () => {
  it('form = bawaan + draf, atau versi terbit bila belum ada draf', async () => {
    handler = () => json(200, { data: record({ published: { hero: { lede: 'Terbit' } } }) })
    const editor = usePageEditor('home')
    expect(editor.form.value).toEqual(getDefaults('home'))
    await editor.load()
    expect(editor.form.value.hero.lede).toBe('Terbit')
    expect(editor.form.value.hero.title_lead).toBe(getDefaults('home').hero.title_lead)
    expect(editor.dirty.value).toBe(false)
    expect(editor.hasDraft.value).toBe(false)
  })

  it('galat memuat disimpan di error tanpa mengubah form', async () => {
    handler = () => json(500, { message: 'Server error' })
    const editor = usePageEditor('home')
    await editor.load()
    expect(editor.error.value.status).toBe(500)
    expect(editor.form.value).toEqual(getDefaults('home'))
  })

  it('save hanya mengirim isian yang berbeda dari bawaan dan menandai bersih', async () => {
    handler = (path, method, body) =>
      json(200, { data: record(method === 'PUT' ? { draft: body.content, has_draft: true } : {}) })
    const editor = usePageEditor('home')
    await editor.load()
    editor.form.value.hero.lede = 'Baru'
    expect(editor.dirty.value).toBe(true)

    expect(await editor.save()).toBe(true)
    expect(calls.at(-1).body).toEqual({ content: { hero: { lede: 'Baru' } } })
    expect(editor.dirty.value).toBe(false)
    expect(editor.hasDraft.value).toBe(true)
  })

  it('galat 422 menjadi fieldErrors per jalur bertitik', async () => {
    handler = (path, method) =>
      method === 'PUT'
        ? json(422, { message: 'Data tidak valid.', errors: { 'hero.lede': ['Terlalu panjang.'] } })
        : json(200, { data: record() })
    const editor = usePageEditor('home')
    await editor.load()
    editor.form.value.hero.lede = 'x'
    expect(await editor.save()).toBe(false)
    expect(editor.fieldErrors.value).toEqual({ 'hero.lede': 'Terlalu panjang.' })
    expect(editor.dirty.value).toBe(true)
  })

  it('publish menyimpan perubahan dulu, lalu memperbarui cache konten publik', async () => {
    let item = record()
    handler = (path, method, body) => {
      if (method === 'PUT') item = record({ draft: body.content, has_draft: true })
      if (method === 'POST') item = record({ published: item.draft, published_at: 'x' })
      return json(200, { data: item })
    }
    const editor = usePageEditor('home')
    await editor.load()
    editor.form.value.hero.lede = 'Terbit baru'
    expect(await editor.publish()).toBe(true)
    expect(writes()).toEqual(['PUT /admin/pages/home', 'POST /admin/pages/home/publish'])
    expect(editor.hasDraft.value).toBe(false)

    // Halaman publik yang sudah dibuka langsung memakai versi terbaru tanpa memanggil API lagi.
    const before = calls.length
    const { content } = usePageContent('home')
    expect(content.value.hero.lede).toBe('Terbit baru')
    expect(calls.length).toBe(before)
  })

  it('publish berhenti bila penyimpanan gagal', async () => {
    handler = (path, method) =>
      method === 'PUT'
        ? json(422, { message: 'x', errors: { 'hero.lede': ['Salah.'] } })
        : json(200, { data: record() })
    const editor = usePageEditor('home')
    await editor.load()
    editor.form.value.hero.lede = 'x'
    expect(await editor.publish()).toBe(false)
    expect(writes()).toEqual(['PUT /admin/pages/home'])
  })

  it('discard membuang draf dan form kembali ke versi terbit', async () => {
    handler = (path, method) =>
      method === 'DELETE'
        ? json(204)
        : json(200, {
            data: record({
              draft: { hero: { lede: 'Draf' } },
              published: { hero: { lede: 'Terbit' } },
              has_draft: true,
            }),
          })
    const editor = usePageEditor('home')
    await editor.load()
    expect(editor.form.value.hero.lede).toBe('Draf')
    expect(await editor.discard()).toBe(true)
    expect(editor.form.value.hero.lede).toBe('Terbit')
    expect(editor.hasDraft.value).toBe(false)
  })

  it('restore mengembalikan draf sebelumnya untuk Urungkan, busy aktif selama proses', async () => {
    let item = record({ draft: { hero: { lede: 'Draf saya' } }, has_draft: true })
    handler = (path, method, body) => {
      if (path.endsWith('/restore')) item = { ...item, draft: { hero: { lede: 'Lama' } } }
      if (method === 'PUT') item = { ...item, draft: body.content }
      return json(200, { data: item })
    }
    const editor = usePageEditor('home')
    await editor.load()

    const pending = editor.restore(4)
    expect(editor.busy.value).toBe(true)
    const result = await pending
    expect(result).toEqual({ ok: true, previous: { hero: { lede: 'Draf saya' } } })
    expect(calls.at(-1).path).toBe('/admin/pages/home/revisions/4/restore')
    expect(editor.form.value.hero.lede).toBe('Lama')
    expect(editor.busy.value).toBe(false)

    expect(await editor.restoreDraft(result.previous)).toBe(true)
    expect(calls.at(-1)).toMatchObject({
      method: 'PUT',
      body: { content: { hero: { lede: 'Draf saya' } } },
    })
    expect(editor.form.value.hero.lede).toBe('Draf saya')
  })

  it('restore yang gagal (404) tidak mengubah form', async () => {
    handler = (path) =>
      path.endsWith('/restore')
        ? json(404, { message: 'Revisi tidak ditemukan.' })
        : json(200, { data: record({ published: { hero: { lede: 'Terbit' } } }) })
    const editor = usePageEditor('home')
    await editor.load()
    const result = await editor.restore(99)
    expect(result.ok).toBe(false)
    expect(editor.saveError.value.status).toBe(404)
    expect(editor.form.value.hero.lede).toBe('Terbit')
  })
})

describe('usePageEditor: jadwal terbit (E9-21)', () => {
  const AT = '2026-12-11T09:00:00+07:00'

  it('schedule menyimpan perubahan dulu lalu menjadwalkan; scheduledAt mengikuti respons', async () => {
    let item = record({ draft: { hero: { lede: 'Draf' } }, has_draft: true })
    handler = (path, method, body) => {
      if (method === 'PUT') item = { ...item, draft: body.content }
      if (path.endsWith('/schedule') && method === 'POST')
        item = { ...item, scheduled_at: AT, scheduled_by: 'Fathin' }
      return json(200, { data: item })
    }
    const editor = usePageEditor('home')
    await editor.load()
    expect(editor.scheduledAt.value).toBeNull()
    editor.form.value.hero.lede = 'Draf terbaru'

    const pending = editor.schedule('2026-12-11T02:00:00.000Z')
    expect(editor.busy.value).toBe(true)
    expect(await pending).toBe(true)

    expect(writes()).toEqual(['PUT /admin/pages/home', 'POST /admin/pages/home/schedule'])
    expect(calls.at(-1).body).toEqual({ publish_at: '2026-12-11T02:00:00.000Z' })
    expect(editor.scheduledAt.value).toBe(AT)
    expect(editor.form.value.hero.lede).toBe('Draf terbaru')
    expect(editor.dirty.value).toBe(false)
    expect(editor.busy.value).toBe(false)
  })

  it('schedule berhenti bila penyimpanan gagal, dan galat 422 disimpan di saveError', async () => {
    handler = (path, method) => {
      if (method === 'PUT')
        return json(422, {
          message: 'Periksa isian.',
          errors: { 'content.hero.lede': ['Wajib diisi.'] },
        })
      if (method === 'POST') return json(422, { message: 'Simpan draf dulu sebelum menjadwalkan.' })
      return json(200, { data: record() })
    }
    const editor = usePageEditor('home')
    await editor.load()
    editor.form.value.hero.lede = ''
    expect(await editor.schedule(AT)).toBe(false)
    expect(writes()).toEqual(['PUT /admin/pages/home'])

    editor.form.value.hero.lede = getDefaults('home').hero.lede
    expect(await editor.schedule(AT)).toBe(false)
    expect(editor.saveError.value.message).toBe('Simpan draf dulu sebelum menjadwalkan.')
  })

  it('cancelSchedule menghapus jadwal tanpa menyentuh isian yang belum disimpan', async () => {
    const item = record({ draft: { hero: { lede: 'Draf' } }, has_draft: true, scheduled_at: AT })
    handler = (path, method) =>
      json(200, { data: method === 'DELETE' ? { ...item, scheduled_at: null } : item })
    const editor = usePageEditor('home')
    await editor.load()
    editor.form.value.hero.lede = 'Sedang diketik'

    expect(await editor.cancelSchedule()).toBe(true)
    expect(writes()).toEqual(['DELETE /admin/pages/home/schedule'])
    expect(editor.scheduledAt.value).toBeNull()
    expect(editor.form.value.hero.lede).toBe('Sedang diketik')
    expect(editor.dirty.value).toBe(true)
  })

  it('discard ikut menghapus jadwal', async () => {
    handler = (path, method) =>
      method === 'DELETE'
        ? json(204)
        : json(200, {
            data: record({ draft: { hero: { lede: 'D' } }, has_draft: true, scheduled_at: AT }),
          })
    const editor = usePageEditor('home')
    await editor.load()
    expect(await editor.discard()).toBe(true)
    expect(editor.scheduledAt.value).toBeNull()
  })
})

describe('usePageRevisions', () => {
  it('memuat daftar revisi halaman', async () => {
    handler = () => json(200, { data: [{ id: 2 }, { id: 1 }] })
    const { revisions, loaded, load } = usePageRevisions('about')
    await load()
    expect(calls[0].path).toBe('/admin/pages/about/revisions')
    expect(revisions.value.map((r) => r.id)).toEqual([2, 1])
    expect(loaded.value).toBe(true)
  })

  it('galat disimpan dan bisa dicoba lagi', async () => {
    handler = () => json(500, {})
    const { error, loading, load } = usePageRevisions('about')
    await load()
    expect(error.value).not.toBeNull()
    expect(loading.value).toBe(false)
    handler = () => json(200, { data: [] })
    await load()
    expect(error.value).toBeNull()
  })
})

describe('setPublishedContent', () => {
  it('mengganti cache halaman sehingga semua pemakai ikut berubah', async () => {
    handler = () => json(200, { data: { key: 'about', content: {} } })
    const { content } = usePageContent('about')
    setPublishedContent('about', { intro: { manifesto: 'Diperbarui' } })
    expect(content.value.intro.manifesto).toBe('Diperbarui')
  })
})
