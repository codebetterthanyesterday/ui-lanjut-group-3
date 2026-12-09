import { expect, test } from '@playwright/test'
import { mockApi, seedSession, VALID_TOKEN } from './support/mock-api'
import { mockPages } from './support/mock-pages'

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

test('admin membuka Tampilan situs, mengubah Beranda, dan menyimpan draf', async ({
  page,
  isMobile,
}) => {
  let home = record('home')
  const sent = []

  await mockApi(page)
  await seedSession(page, VALID_TOKEN)
  await page.route('**/api/members', (route) => route.fulfill({ json: { data: [] } }))
  await page.route('**/api/admin/pages', (route) => route.fulfill({ json: { data: [home] } }))
  await page.route('**/api/admin/pages/home', async (route) => {
    const request = route.request()
    expect(request.headers().authorization).toBe('Bearer ' + VALID_TOKEN)
    if (request.method() === 'PUT') {
      const { content } = request.postDataJSON()
      sent.push(content)
      if (content.hero?.title_lead?.length > 24) {
        return route.fulfill({
          status: 422,
          json: {
            message: 'Periksa isian.',
            errors: { 'hero.title_lead': ['Judul awal maksimal 24 karakter.'] },
          },
        })
      }
      home = record('home', { draft: content, has_draft: true, updated_by: 'Admin' })
    }
    await route.fulfill({ json: { data: home } })
  })

  await page.goto('/admin')
  const menu = isMobile
    ? page.getByRole('banner')
    : page.getByRole('navigation', { name: 'Tautan lain' })
  await menu.getByRole('link', { name: 'Tampilan situs' }).click()
  await expect(page).toHaveURL('/admin/pages')
  await page.getByRole('link', { name: /Beranda/ }).click()
  await expect(page).toHaveURL('/admin/pages/home')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Beranda')

  // Galat 422 tampil di bawah isiannya.
  await page.getByLabel('Judul awal').fill('Judul yang jauh terlalu panjang')
  await page.getByRole('button', { name: 'Simpan draf' }).click()
  await expect(page.getByText('Judul awal maksimal 24 karakter.')).toBeVisible()

  // Kembalikan ke bawaan, lalu ubah kalimat pembuka lewat pencarian isian.
  await page.getByRole('button', { name: 'Kembalikan ke bawaan' }).first().click()
  await page.getByRole('combobox', { name: 'Cari isian' }).fill('kalimat pembuka')
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Kalimat pembuka')).toBeFocused()
  await page.getByLabel('Kalimat pembuka').fill('Kami membangun web yang rapi.')
  await page.getByRole('button', { name: 'Simpan draf' }).click()

  await expect(page.getByText('Draf disimpan.')).toBeVisible()
  await expect(page.getByText('Ada draf belum terbit')).toBeVisible()
  expect(sent.at(-1)).toEqual({ hero: { lede: 'Kami membangun web yang rapi.' } })
})

test('terbitkan, buang draf, dan peringatan saat meninggalkan editor', async ({ page }) => {
  await mockApi(page)
  await seedSession(page, VALID_TOKEN)
  await page.route('**/api/members', (route) => route.fulfill({ json: { data: [] } }))
  await page.route('**/api/projects*', (route) =>
    route.fulfill({ json: { data: [], meta: { total: 0 } } }),
  )
  await mockPages(page)

  await page.goto('/admin/pages/home')
  const lede = page.getByLabel('Kalimat pembuka')
  await expect(page.getByRole('button', { name: 'Terbitkan' })).toBeDisabled()

  // Ubah lalu langsung Terbitkan: perubahan ikut disimpan dulu.
  await lede.fill('Versi terbit pertama.')
  await page.getByRole('button', { name: 'Terbitkan' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('termasuk perubahan yang belum disimpan')
  await dialog.getByRole('button', { name: 'Terbitkan' }).click()
  await expect(page.getByText('Beranda diterbitkan.')).toBeVisible()
  await expect(page.locator('.ahead').getByText('Terbit', { exact: true })).toBeVisible()

  // Simpan draf lalu buang: isian kembali ke versi terbit.
  await lede.fill('Draf yang akan dibuang.')
  await page.getByRole('button', { name: 'Simpan draf' }).click()
  await expect(page.locator('.ahead').getByText('Ada draf belum terbit')).toBeVisible()
  await page.getByRole('button', { name: 'Buang draf' }).click()
  await dialog.getByRole('button', { name: 'Buang draf' }).click()
  await expect(lede).toHaveValue('Versi terbit pertama.')
  await expect(page.getByRole('button', { name: 'Buang draf' })).toHaveCount(0)

  // Perubahan belum disimpan: pindah halaman memunculkan dialog.
  await lede.fill('Belum disimpan.')
  await page.getByRole('link', { name: 'Tampilan situs' }).first().click()
  await expect(dialog).toContainText('Tinggalkan tanpa menyimpan?')
  await dialog.getByRole('button', { name: 'Tetap di sini' }).click()
  await expect(page).toHaveURL('/admin/pages/home')
  await expect(lede).toHaveValue('Belum disimpan.')

  await page.getByRole('link', { name: 'Tampilan situs' }).first().click()
  await dialog.getByRole('button', { name: 'Buang perubahan' }).click()
  await expect(page).toHaveURL('/admin/pages')

  // Pengunjung melihat versi terbit, bukan draf.
  await page.goto('/')
  await expect(page.getByText('Versi terbit pertama.')).toBeVisible()
})
