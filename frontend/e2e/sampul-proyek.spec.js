import { expect, test } from '@playwright/test'
import { mockApi, seedSession, VALID_TOKEN } from './support/mock-api'
import { mockProjects } from './support/mock-projects'
import { openSection } from './support/panel.js'

const loaded = (img) => img.evaluate((el) => el.complete && el.naturalWidth > 0)

test.beforeEach(async ({ page }) => {
  await mockApi(page)
  await page.route('**/api/members*', (route) => route.fulfill({ json: { data: [] } }))
  await page.route('**/api/pages/*', (route) => route.fulfill({ json: { data: { content: {} } } }))
  await mockProjects(page)
})

test('Karya: kartu dengan sampul menampilkan gambar, tanpa sampul memakai ilustrasi', async ({
  page,
}) => {
  await page.goto('/projects')
  const card = (title) => page.locator('a.work', { hasText: title })

  // Sampul dari Media, alt dari alt_text.
  const dasbor = card('Gatra Dasbor').getByRole('img', {
    name: 'Dasbor Gatra dengan grafik penjualan',
  })
  await expect(dasbor).toHaveAttribute('loading', 'lazy')
  await dasbor.scrollIntoViewIfNeeded()
  await expect.poll(() => loaded(dasbor)).toBe(true)

  // Alt kosong -> judul proyek.
  await expect(card('Pasar Tani').locator('.art img')).toHaveAttribute('alt', 'Pasar Tani')

  // Tanpa sampul -> ProjectArt, tanpa <img>.
  await expect(card('Kopi Kita').locator('.art img')).toHaveCount(0)
  await expect(card('Kopi Kita').getByRole('img', { name: 'Ilustrasi Kopi Kita' })).toBeVisible()

  // Berkas sampul hilang (404) -> kembali ke ilustrasi, tanpa ikon gambar rusak.
  const rusak = card('Sampul Rusak')
  await rusak.scrollIntoViewIfNeeded()
  await expect(rusak.locator('.art img')).toHaveCount(0)
  await expect(rusak.getByRole('img', { name: 'Ilustrasi Sampul Rusak' })).toBeVisible()

  // Rasio kartu tetap 4:3 dengan atau tanpa sampul.
  for (const title of ['Gatra Dasbor', 'Kopi Kita']) {
    const box = await card(title).locator('.art').boundingBox()
    expect(Math.abs(box.width / box.height - 4 / 3)).toBeLessThan(0.02)
  }
})

test('detail proyek: sampul di banner, atau ilustrasi bila tidak ada', async ({ page }) => {
  await page.goto('/projects/gatra-dasbor')
  const banner = page.locator('.banner img')
  await expect(banner).toHaveAttribute('alt', 'Dasbor Gatra dengan grafik penjualan')
  await expect(banner).toHaveAttribute('loading', 'eager')
  await expect.poll(() => loaded(banner)).toBe(true)

  await page.goto('/projects/kopi-kita')
  await expect(page.locator('.banner img')).toHaveCount(0)
  await expect(
    page.locator('.banner').getByRole('img', { name: 'Ilustrasi Kopi Kita' }),
  ).toBeVisible()
})

test('editor proyek: sampul tersimpan tampil lagi setelah dimuat ulang', async ({ page }) => {
  await seedSession(page, VALID_TOKEN)
  await page.goto('/admin/projects/1')
  await openSection(page, 'Gambar')
  const uploader = page.locator('.uploader').first() // sampul; uploader kedua milik galeri
  await expect(uploader.locator('.preview img')).toHaveAttribute(
    'src',
    'http://localhost:8000/storage/media/2026/12/sampul-dasbor.jpg',
  )
  await expect(uploader.getByLabel('Teks alternatif (alt text)')).toHaveValue(
    'Dasbor Gatra dengan grafik penjualan',
  )
})
