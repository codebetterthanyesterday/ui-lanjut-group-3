// Tiruan API konten halaman (E9) yang menyimpan state: draf, terbit, dan buang draf.
// Halaman publik (GET /api/pages/:key) hanya melihat versi terbit.
// Setiap terbit dicatat sebagai revisi (E9-15); pulihkan revisi mengisi draf.
// Jadwal terbit (E9-21): draf terjadwal diterbitkan saat dibaca bila `now()` sudah lewat
// jadwalnya, seperti backend. `now` bisa diganti agar test bisa memajukan waktu.
import { expect } from '@playwright/test'
import { VALID_TOKEN } from './mock-api'

export async function mockPages(page, { initial = {}, validate, now = () => Date.now() } = {}) {
  const store = {}
  const revisions = {} // key -> [{ id, content, published_at, published_by }], terbaru dulu
  let nextRevision = 1
  const record = (key) => {
    store[key] ??= {
      draft: null,
      published: initial[key] ?? {},
      published_at: null,
      scheduled_at: null,
    }
    const item = store[key]
    return { key, ...item, has_draft: item.draft !== null, updated_at: null, updated_by: 'Admin' }
  }

  function publish(key) {
    const item = store[key]
    item.published = item.draft
    item.draft = null
    item.scheduled_at = null
    item.published_at = `2026-12-09T0${nextRevision}:00:00Z`
    revisions[key] = [
      {
        id: nextRevision,
        content: item.published,
        published_at: item.published_at,
        published_by: 'Admin',
      },
      ...(revisions[key] ?? []),
    ]
    nextRevision++
  }

  function publishDue() {
    for (const [key, item] of Object.entries(store)) {
      if (item.scheduled_at && item.draft !== null && Date.parse(item.scheduled_at) <= now()) {
        publish(key)
      }
    }
  }

  await page.route('**/api/pages/*', (route) => {
    publishDue()
    const key = new URL(route.request().url()).pathname.split('/').pop()
    route.fulfill({ json: { data: { key, content: record(key).published, published_at: null } } })
  })
  await page.route('**/api/admin/pages', (route) => {
    publishDue()
    route.fulfill({ json: { data: Object.keys(store).map(record) } })
  })
  await page.route('**/api/admin/pages/**', async (route) => {
    const request = route.request()
    expect(request.headers().authorization).toBe('Bearer ' + VALID_TOKEN)
    const [, key, action] = new URL(request.url()).pathname.match(/admin\/pages\/([^/]+)\/?(.*)$/)
    publishDue()
    record(key) // pastikan halaman ada di store
    const item = store[key]
    const method = request.method()

    if (method === 'GET' && action === 'revisions') {
      return route.fulfill({ json: { data: revisions[key] ?? [] } })
    }
    const restore = action.match(/^revisions\/(\d+)\/restore$/)
    if (method === 'POST' && restore) {
      const rev = (revisions[key] ?? []).find((r) => r.id === Number(restore[1]))
      if (!rev) return route.fulfill({ status: 404, json: { message: 'Revisi tidak ditemukan.' } })
      item.draft = rev.content
    } else if (method === 'PUT') {
      const { content } = request.postDataJSON()
      const errors = validate?.(key, content)
      if (errors) return route.fulfill({ status: 422, json: { message: 'Periksa isian.', errors } })
      item.draft = content
    } else if (method === 'POST' && action === 'publish') {
      publish(key)
    } else if (method === 'DELETE' && action === 'draft') {
      item.draft = null
      item.scheduled_at = null
      return route.fulfill({ status: 204 })
    } else if (method === 'POST' && action === 'schedule') {
      if (item.draft === null) {
        return route.fulfill({
          status: 422,
          json: { message: 'Simpan draf dulu sebelum menjadwalkan.' },
        })
      }
      item.scheduled_at = request.postDataJSON().publish_at
    } else if (method === 'DELETE' && action === 'schedule') {
      item.scheduled_at = null
    }
    await route.fulfill({ json: { data: record(key) } })
  })
  return store
}
