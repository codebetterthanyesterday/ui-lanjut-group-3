import { expect, test } from '@playwright/test'
import { mockApi, seedSession, VALID_TOKEN } from './support/mock-api'
import { mockMembers } from './support/mock-members'
import { mockProjects } from './support/mock-projects'
import { openSection } from './support/panel.js'

test.beforeEach(async ({ page }) => {
  await mockApi(page)
  await page.route('**/api/pages/*', (route) => route.fulfill({ json: { data: { content: {} } } }))
  await mockProjects(page)
  await mockMembers(page)
})

test('detail proyek: galeri berketerangan, lightbox dengan keyboard, fokus kembali', async ({
  page,
}) => {
  await page.goto('/projects/gatra-dasbor')
  const gallery = page.getByRole('region', { name: 'Galeri' })
  await gallery.scrollIntoViewIfNeeded()
  await expect(gallery.getByRole('listitem')).toHaveCount(4)
  await expect(gallery.locator('figcaption')).toHaveCount(3)
  // Berkas hilang -> placeholder, tanpa ikon gambar rusak.
  await expect(gallery.locator('li').nth(2).locator('img')).toHaveCount(0)

  const thumb = gallery.getByRole('button', { name: /Perbesar gambar 1 dari 4/ })
  await thumb.click()
  const box = page.getByRole('dialog', { name: 'Galeri' })
  await expect(box).toBeVisible()
  await expect(box.getByRole('button', { name: 'Tutup galeri' })).toBeFocused()
  await expect(box.locator('.counter')).toHaveText('1 / 4')
  await expect(box.locator('figcaption')).toHaveText('Halaman masuk dengan validasi per kolom')
  await expect(box.locator('img')).toHaveAttribute('alt', 'Halaman masuk Gatra')

  await page.keyboard.press('ArrowRight')
  await expect(box.locator('.counter')).toHaveText('2 / 4')
  await expect(box.locator('figcaption')).toHaveCount(0)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(box.locator('.counter')).toHaveText('4 / 4')
  await box.getByRole('button', { name: 'Gambar berikutnya' }).click()
  await expect(box.locator('.counter')).toHaveText('1 / 4')

  // Overlay menutupi layar, scroll halaman terkunci.
  const viewport = page.viewportSize()
  expect(await box.boundingBox()).toEqual({
    x: 0,
    y: 0,
    width: viewport.width,
    height: viewport.height,
  })
  expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe('hidden')

  await page.keyboard.press('Escape')
  await expect(box).toHaveCount(0)
  await expect(thumb).toBeFocused()

  // Proyek tanpa galeri: seksi tidak ada.
  await page.goto('/projects/kopi-kita')
  await expect(page.getByRole('region', { name: 'Galeri' })).toHaveCount(0)
})

test('editor proyek: galeri dimuat, ditambah dari Media, diurutkan, lalu disimpan', async ({
  page,
}) => {
  await seedSession(page, VALID_TOKEN)
  await page.route('**/api/admin/media?*', (route) =>
    route.fulfill({
      json: {
        data: [
          {
            id: 31,
            url: 'http://localhost:8000/storage/media/2026/12/galeri-masuk.jpg',
            alt_text: 'Sudah di galeri',
            original_name: 'masuk.jpg',
          },
          {
            id: 40,
            url: 'http://localhost:8000/storage/media/2026/12/sampul-aplikasi.jpg',
            alt_text: 'Aplikasi mobile',
            original_name: 'aplikasi.jpg',
          },
        ],
      },
    }),
  )
  let saved = null
  await page.route('**/api/admin/projects/1', async (route) => {
    if (route.request().method() === 'GET') return route.fallback()
    saved = route.request().postDataJSON()
    return route.fulfill({
      json: {
        data: { id: 1, slug: 'gatra-dasbor', title: 'Gatra Dasbor', tone: 'blue', gallery: [] },
      },
    })
  })

  await page.goto('/admin/projects/1')
  await openSection(page, 'Gambar')
  const editor = page.getByRole('region', { name: 'Galeri proyek' })
  await expect(editor.locator('.count')).toHaveText('4 / 20')
  await expect(editor.getByLabel('Keterangan gambar 1')).toHaveValue(
    'Halaman masuk dengan validasi per kolom',
  )

  // Tombol dipicu lewat keyboard (fokus + Enter): sekaligus menguji aksesibilitasnya, dan
  // menghindari klik yang meleset saat halaman editor di HP masih menggulir.
  const press = async (name) => {
    await editor.getByRole('button', { name }).focus()
    await page.keyboard.press('Enter')
  }
  await press('Pilih dari Media')
  const picker = page.getByRole('dialog', { name: 'Pilih dari Media' })
  // Gambar yang sudah ada di galeri tidak ditawarkan lagi.
  await expect(picker.getByRole('button', { name: /^Pilih / })).toHaveCount(1)
  await picker.getByRole('button', { name: 'Pilih Aplikasi mobile' }).click()
  await picker.getByRole('button', { name: 'Selesai' }).click()
  await expect(editor.locator('.count')).toHaveText('5 / 20')
  await editor.getByLabel('Keterangan gambar 5').fill('Versi mobile')
  await press('Pindahkan gambar 5 ke atas')
  await press('Hapus gambar 3 dari galeri')

  await page.getByRole('button', { name: 'Simpan perubahan' }).click()
  await expect
    .poll(() => saved?.gallery)
    .toEqual([
      { media_id: 31, caption: 'Halaman masuk dengan validasi per kolom' },
      { media_id: 32, caption: null },
      { media_id: 40, caption: 'Versi mobile' },
      { media_id: 11, caption: 'Dasbor penjualan harian' },
    ])
})
