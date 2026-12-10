import { expect, test } from '@playwright/test'
import { mockApi, seedSession, VALID_TOKEN } from './support/mock-api'
import { mockMembers } from './support/mock-members'
import { mockProjects } from './support/mock-projects'

const ICON = 'http://localhost:8000/storage/media/2026/12/logo-gatra.png'

test.beforeEach(async ({ page }) => {
  await mockApi(page)
  await page.route('**/api/pages/*', (route) => route.fulfill({ json: { data: { content: {} } } }))
  await mockProjects(page)
  await mockMembers(page)
})

test('Karya: chip filter berikon, tanpa ikon memakai huruf awal', async ({ page }) => {
  await page.goto('/projects')
  const tabs = page.getByRole('tablist', { name: /kategori/i })
  const web = tabs.getByRole('tab', { name: /Web App/ })
  await expect(web.locator('img')).toHaveAttribute('src', ICON)
  await expect(tabs.getByRole('tab', { name: /Mobile/ }).locator('.letter')).toHaveAttribute(
    'data-letter',
    'M',
  )
  // Nama tab tetap bersih untuk pembaca layar (ikon dekoratif).
  await expect(web).toHaveText(/^\s*Web App1$/)
  // Label kategori di kartu juga berikon.
  await expect(
    page.locator('a.work', { hasText: 'Gatra Dasbor' }).locator('.meta img'),
  ).toHaveAttribute('src', ICON)
})

test('admin Kategori: tambah dengan ikon dari unggahan, ubah, lalu hapus dengan konfirmasi', async ({
  page,
}) => {
  await seedSession(page, VALID_TOKEN)
  let list = [
    {
      id: 1,
      name: 'Web App',
      slug: 'web-app',
      sort_order: 1,
      icon_media_id: null,
      icon: null,
      project_count: 2,
    },
  ]
  const calls = []
  await page.route('**/api/admin/media', (route) =>
    route.fulfill({ status: 201, json: { data: { id: 77, url: ICON, alt_text: 'Ikon Mobile' } } }),
  )
  await page.route('**/api/admin/categories**', async (route) => {
    const request = route.request()
    const method = request.method()
    const id = Number(new URL(request.url()).pathname.split('/').pop())
    const body = request.postDataJSON?.() ?? null
    calls.push({ method, id, body })
    if (method === 'POST') {
      const created = {
        id: 2,
        name: body.name,
        slug: 'mobile',
        sort_order: 2,
        icon_media_id: body.icon_media_id,
        icon: body.icon_media_id ? { id: 77, url: ICON, alt: 'Ikon Mobile' } : null,
        project_count: 0,
      }
      list = [...list, created]
      return route.fulfill({ status: 201, json: { data: created } })
    }
    if (method === 'PATCH') {
      list = list.map((c) => (c.id === id ? { ...c, name: body.name } : c))
      return route.fulfill({ json: { data: list.find((c) => c.id === id) } })
    }
    if (method === 'DELETE') {
      list = list.filter((c) => c.id !== id)
      return route.fulfill({ status: 204 })
    }
    return route.fulfill({ json: { data: list } })
  })

  await page.goto('/admin/categories')
  await expect(page.getByRole('heading', { name: 'Kategori', level: 1 })).toBeVisible()

  await page.getByRole('button', { name: 'Tambah kategori' }).first().click()
  const modal = page.getByRole('dialog', { name: 'Tambah kategori' })
  await modal.getByLabel('Nama kategori').fill('Mobile')
  await modal
    .getByLabel('Unggah ikon Mobile')
    .setInputFiles({ name: 'ikon.png', mimeType: 'image/png', buffer: Buffer.from('png') })
  await expect(modal.locator('.logo-field img')).toHaveAttribute('src', ICON)
  await modal.getByRole('button', { name: 'Tambah', exact: true }).click()
  await expect(page.getByText('Kategori “Mobile” ditambahkan.')).toBeVisible()
  expect(calls.find((c) => c.method === 'POST').body).toEqual({ name: 'Mobile', icon_media_id: 77 })
  await expect(page.locator('tbody tr', { hasText: 'Mobile' }).locator('img')).toHaveAttribute(
    'src',
    ICON,
  )

  await page.getByRole('button', { name: 'Ubah kategori Web App' }).click()
  const edit = page.getByRole('dialog', { name: 'Ubah kategori' })
  await edit.getByLabel('Nama kategori').fill('Aplikasi Web')
  await edit.getByRole('button', { name: 'Simpan' }).click()
  await expect(page.locator('tbody')).toContainText('Aplikasi Web')

  await page.getByRole('button', { name: 'Hapus kategori Aplikasi Web' }).click()
  const confirm = page.getByRole('dialog', { name: /Hapus kategori/ })
  await expect(confirm).toContainText('2 proyek memakai kategori ini')
  await confirm.getByRole('button', { name: 'Hapus kategori' }).click()
  await expect(page.locator('tbody tr')).toHaveCount(1)
})
