import { expect, test } from '@playwright/test'
import { mockApi, seedSession, VALID_TOKEN } from './support/mock-api'
import { mockMembers } from './support/mock-members'
import { mockProjects } from './support/mock-projects'

test.beforeEach(async ({ page }) => {
  await mockApi(page)
  await page.route('**/api/pages/*', (route) => route.fulfill({ json: { data: { content: {} } } }))
  await mockProjects(page)
  await mockMembers(page)
})

test('linimasa pengalaman: logo organisasi, atau inisial bila kosong/gagal', async ({ page }) => {
  await page.goto('/team/fathin?tab=experiences')
  const item = (org) => page.locator('.tl-i', { hasText: org })

  const logo = item('Gatra Studio').locator('.org-logo img')
  await expect(logo).toHaveAttribute('alt', 'Logo Gatra Studio')
  await expect.poll(() => logo.evaluate((el) => el.complete && el.naturalWidth > 0)).toBe(true)

  await expect(item('Lab RPL').locator('.org-logo img')).toHaveCount(0)
  await expect(item('Lab RPL').locator('.initials')).toHaveText('LR')

  // Berkas logo hilang (404) -> inisial, tanpa ikon gambar rusak.
  await expect(item('Kopi Kita Digital').locator('.org-logo img')).toHaveCount(0)
  await expect(item('Kopi Kita Digital').locator('.initials')).toHaveText('KK')

  // Ukuran logo seragam di setiap baris.
  const sizes = await page
    .locator('.tl-i .org-logo')
    .evaluateAll((els) => els.map((el) => [el.offsetWidth, el.offsetHeight]))
  expect(new Set(sizes.map(String)).size).toBe(1)
})

test('editor anggota: logo pengalaman dimuat ulang dan bisa dilepas sebelum disimpan', async ({
  page,
}) => {
  await seedSession(page, VALID_TOKEN)
  let saved = null
  await page.route('**/api/admin/members/1', async (route) => {
    if (route.request().method() === 'GET') return route.fallback()
    saved = route.request().postDataJSON()
    return route.fulfill({ json: { data: { id: 1, slug: 'fathin', name: 'Fathin Abrar' } } })
  })
  await page.goto('/admin/members/1')
  await page.reload()

  await page.getByRole('button', { name: 'Buka semua' }).click()
  for (const row of await page.locator('.rep-toggle').all()) await row.click()
  const fields = page.locator('.logo-field')
  await expect(fields).toHaveCount(3)
  await expect(fields.nth(0).locator('img')).toHaveAttribute('src', /logo-gatra\.png$/)
  await expect(fields.nth(1).locator('.initials')).toHaveText('LR')

  await fields.nth(2).getByRole('button', { name: 'Lepas logo Kopi Kita Digital' }).focus()
  await page.keyboard.press('Enter')
  await page
    .getByRole('button', { name: /^Simpan/ })
    .first()
    .focus()
  await page.keyboard.press('Enter')
  await expect.poll(() => saved?.experiences?.map((e) => e.logo_media_id)).toEqual([51, null, null])
})
