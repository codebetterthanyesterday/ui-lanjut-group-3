// Tiruan API konten halaman (E9) yang menyimpan state: draf, terbit, dan buang draf.
// Halaman publik (GET /api/pages/:key) hanya melihat versi terbit.
import { expect } from '@playwright/test'
import { VALID_TOKEN } from './mock-api'

export async function mockPages(page, { initial = {}, validate } = {}) {
  const store = {}
  const record = (key) => {
    store[key] ??= { draft: null, published: initial[key] ?? {}, published_at: null }
    const item = store[key]
    return { key, ...item, has_draft: item.draft !== null, updated_at: null, updated_by: 'Admin' }
  }

  await page.route('**/api/pages/*', (route) => {
    const key = new URL(route.request().url()).pathname.split('/').pop()
    route.fulfill({ json: { data: { key, content: record(key).published, published_at: null } } })
  })
  await page.route('**/api/admin/pages', (route) =>
    route.fulfill({ json: { data: Object.keys(store).map(record) } }),
  )
  await page.route('**/api/admin/pages/**', async (route) => {
    const request = route.request()
    expect(request.headers().authorization).toBe('Bearer ' + VALID_TOKEN)
    const [, key, action] = new URL(request.url()).pathname.match(/admin\/pages\/([^/]+)\/?(.*)$/)
    record(key) // pastikan halaman ada di store
    const item = store[key]
    const method = request.method()

    if (method === 'PUT') {
      const { content } = request.postDataJSON()
      const errors = validate?.(key, content)
      if (errors) return route.fulfill({ status: 422, json: { message: 'Periksa isian.', errors } })
      item.draft = content
    } else if (method === 'POST' && action === 'publish') {
      item.published = item.draft
      item.draft = null
      item.published_at = '2026-12-09T07:00:00Z'
    } else if (method === 'DELETE' && action === 'draft') {
      item.draft = null
      return route.fulfill({ status: 204 })
    }
    await route.fulfill({ json: { data: record(key) } })
  })
  return store
}
