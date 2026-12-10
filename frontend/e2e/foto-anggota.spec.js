import { expect, test } from '@playwright/test'
import { mockApi, seedSession, VALID_TOKEN } from './support/mock-api'
import { mockMembers } from './support/mock-members'
import { mockProjects } from './support/mock-projects'

const loaded = (img) => img.evaluate((el) => el.complete && el.naturalWidth > 0)

test.beforeEach(async ({ page }) => {
  await mockApi(page)
  await page.route('**/api/pages/*', (route) => route.fulfill({ json: { data: { content: {} } } }))
  await mockProjects(page)
  await mockMembers(page)
})

test('Tim: foto anggota tampil, tanpa foto atau foto hilang memakai avatar inisial', async ({
  page,
  isMobile,
}) => {
  await page.goto('/team')
  const row = (name) => page.locator('a.irow', { hasText: name })
  // HP: avatar di setiap baris. Desktop: avatar muncul di kartu intip saat baris disorot.
  const avatar = async (name) => {
    if (isMobile) return row(name)
    await row(name).hover()
    return page.locator('.peek')
  }

  const fathin = (await avatar('Fathin')).locator('img')
  await expect(fathin).toHaveAttribute('alt', 'Potret Fathin Abrar')
  await expect.poll(() => loaded(fathin)).toBe(true)
  // Alt kosong -> nama anggota.
  await expect((await avatar('Yudi')).locator('img')).toHaveAttribute('alt', 'Yudi Pratama')

  // Tanpa foto: avatar inisial (svg), tanpa <img>.
  const junhaikal = await avatar('Junhaikal')
  await expect(junhaikal.locator('img')).toHaveCount(0)
  await expect(junhaikal.locator('[aria-label="Junhaikal"]')).toBeVisible()

  // Foto 404: kembali ke avatar inisial, tanpa ikon gambar rusak.
  const adam = await avatar('Adam')
  await expect(adam.locator('img')).toHaveCount(0)
  await expect(adam.locator('[aria-label="Adam Priyatna"]')).toBeVisible()
})

test('detail anggota dan kru proyek memakai foto', async ({ page }) => {
  await page.goto('/team/fathin')
  const hero = page.locator('.pic img')
  await expect(hero).toHaveAttribute('alt', 'Potret Fathin Abrar')
  await expect.poll(() => loaded(hero)).toBe(true)

  await page.goto('/team/junhaikal')
  await expect(page.locator('.pic img')).toHaveCount(0)
  await expect(page.locator('.pic').getByRole('img', { name: 'Junhaikal' })).toBeVisible()

  await page.goto('/projects/gatra-dasbor')
  const crew = page.locator('.crew img').first()
  await crew.scrollIntoViewIfNeeded()
  await expect(crew).toHaveAttribute('alt', 'Potret Fathin')
  await expect.poll(() => loaded(crew)).toBe(true)
})

test('editor anggota: foto tersimpan tampil lagi setelah dimuat ulang', async ({ page }) => {
  await seedSession(page, VALID_TOKEN)
  await page.goto('/admin/members/1')
  await page.reload()
  const uploader = page.locator('.uploader')
  await expect(uploader.locator('.preview img')).toHaveAttribute(
    'src',
    'http://localhost:8000/storage/media/2026/12/foto-fathin.jpg',
  )
  await expect(uploader.getByLabel('Teks alternatif (alt text)')).toHaveValue('Potret Fathin Abrar')
  await expect(page.locator('.prev-av img')).toHaveAttribute('alt', 'Potret Fathin Abrar')
})
