import { expect, test } from '@playwright/test'
import { mockApi, seedSession, VALID_TOKEN } from './support/mock-api'
import { mockMembers } from './support/mock-members'
import { mockPages } from './support/mock-pages'
import { mockProjects } from './support/mock-projects'

const HERO = 'http://localhost:8000/storage/media/2026/12/hero-tim.jpg'

test.beforeEach(async ({ page }) => {
  await mockApi(page)
  await mockProjects(page)
  await mockMembers(page)
})

test('tanpa gambar hero: Beranda tetap seperti semula', async ({ page }) => {
  await mockPages(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.locator('.hero-media')).toHaveCount(0)
})

test('gambar hero diisi di CMS, tampil di pratinjau, lalu tampil di Beranda setelah terbit', async ({
  page,
  isMobile,
}) => {
  await mockPages(page)
  await seedSession(page, VALID_TOKEN)
  await page.goto('/admin/pages/home')

  const field = page.locator('[data-path="hero.image"]')
  await field.getByLabel('Teks alternatif (alt text)').fill('Tim sedang berdiskusi')
  await field.getByLabel('Atau tempel URL gambar').fill(HERO)
  await field.getByLabel('Atau tempel URL gambar').press('Tab')

  if (isMobile) await page.getByRole('button', { name: 'Pratinjau' }).click()
  const preview = page.frameLocator('.preview-pane iframe')
  await expect(preview.locator('.hero-media img')).toHaveAttribute('src', HERO)
  if (isMobile) await page.getByRole('button', { name: 'Tutup pratinjau' }).click()

  await page.getByRole('button', { name: 'Terbitkan' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Terbitkan' }).click()
  await expect(page.getByText('Beranda diterbitkan.').last()).toBeVisible()

  await page.goto('/')
  const img = page.locator('.hero-media img')
  await expect(img).toHaveAttribute('alt', 'Tim sedang berdiskusi')
  await expect(img).toHaveAttribute('fetchpriority', 'high')
  await expect(img).toHaveAttribute('loading', 'eager')
  await expect.poll(() => img.evaluate((el) => el.complete && el.naturalWidth > 0)).toBe(true)

  // Rasio tetap: 2.4:1 di desktop, 4:3 di HP.
  const box = await page.locator('.hero-media').boundingBox()
  expect(Math.abs(box.width / box.height - (isMobile ? 4 / 3 : 2.4))).toBeLessThan(0.03)
})

test('gambar hero yang gagal dimuat disembunyikan', async ({ page }) => {
  await mockPages(page, {
    initial: {
      home: {
        hero: {
          image: { url: 'http://localhost:8000/storage/media/2026/12/hilang.jpg', alt: 'x' },
        },
      },
    },
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.locator('.hero-media')).toHaveCount(0)
})
