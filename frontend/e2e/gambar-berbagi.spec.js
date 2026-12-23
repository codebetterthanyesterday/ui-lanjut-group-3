import { expect, test } from '@playwright/test'
import { mockApi, seedSession, VALID_TOKEN } from './support/mock-api'
import { mockMembers } from './support/mock-members'
import { mockPages } from './support/mock-pages'
import { mockProjects } from './support/mock-projects'
import { openSection } from './support/panel.js'

const meta = (page, selector) =>
  page.locator(`head meta[${selector}]`).evaluateAll((tags) => tags.map((t) => t.content))

test.beforeEach(async ({ page }) => {
  await mockApi(page)
  await mockProjects(page)
  await mockMembers(page)
})

test('gambar berbagi diisi di CMS lalu menjadi og:image halaman publik', async ({
  page,
  baseURL,
}) => {
  await mockPages(page)
  await seedSession(page, VALID_TOKEN)
  await page.goto('/admin/pages/home')
  await openSection(page, 'SEO')

  const field = page.locator('[data-path="seo.image"]')
  await field.getByLabel('Atau tempel URL gambar').fill('/og-default.png')
  await field.getByLabel('Atau tempel URL gambar').press('Tab')
  await field.getByLabel('Teks alternatif (alt text)').fill('Kartu berbagi Beranda')
  await expect(page.locator('.share img:not(.fallback)')).toHaveAttribute('src', '/og-default.png')

  await page.getByRole('button', { name: 'Terbitkan' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Terbitkan' }).click()
  await expect(page.getByText('Beranda diterbitkan.').last()).toBeVisible()

  await page.goto('/')
  await expect.poll(() => meta(page, 'property="og:image:alt"')).toEqual(['Kartu berbagi Beranda'])
  expect(await meta(page, 'property="og:image"')).toEqual([`${baseURL}/og-default.png`])
  expect(await meta(page, 'name="twitter:card"')).toEqual(['summary_large_image'])
  expect(await meta(page, 'property="og:url"')).toEqual([`${baseURL}/`])
})

test('detail proyek memakai sampul; tanpa sampul jatuh ke gambar merek bawaan', async ({
  page,
  baseURL,
}) => {
  await page.route('**/api/pages/*', (route) => route.fulfill({ json: { data: { content: {} } } }))
  await page.goto('/projects/gatra-dasbor')
  await expect
    .poll(() => meta(page, 'property="og:image"'))
    .toEqual(['http://localhost:8000/storage/media/2026/12/sampul-dasbor.jpg'])
  expect(await meta(page, 'property="og:image:alt"')).toEqual([
    'Dasbor Gatra dengan grafik penjualan',
  ])
  expect(await meta(page, 'property="og:type"')).toEqual(['article'])
  expect(await meta(page, 'property="og:image:width"')).toEqual(['800'])

  // Pindah ke proyek tanpa sampul: tag tidak menumpuk dan kembali ke bawaan.
  await page.goto('/projects/kopi-kita')
  await expect.poll(() => meta(page, 'property="og:image"')).toEqual([`${baseURL}/og-default.png`])
  expect(await meta(page, 'property="og:image:width"')).toEqual(['1200'])

  // Detail anggota memakai fotonya.
  await page.goto('/team/fathin')
  await expect
    .poll(() => meta(page, 'property="og:image"'))
    .toEqual(['http://localhost:8000/storage/media/2026/12/foto-fathin.jpg'])
  expect(await meta(page, 'property="og:type"')).toEqual(['profile'])
})

test('index.html membawa og:image bawaan untuk crawler tanpa JavaScript', async ({ request }) => {
  const html = await (await request.get('/')).text()
  expect(html).toContain('<meta property="og:image" content="/og-default.png" />')
  expect((await request.get('/og-default.png')).headers()['content-type']).toContain('image/png')
})
