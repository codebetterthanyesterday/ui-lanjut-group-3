// E9-18: skenario ujung-ke-ujung CMS Tampilan situs dengan API tiruan.
// Admin login -> ubah kalimat pembuka Beranda -> simpan draf (publik tetap) -> terbitkan
// (publik berubah) -> pulihkan revisi sebelumnya -> terbitkan lagi (publik kembali).
import { expect, test } from '@playwright/test'
import { ADMIN, mockApi } from './support/mock-api'
import { mockPages } from './support/mock-pages'
import { getDefaults } from '../src/content'
import { menuAction } from './support/panel.js'

const DEFAULT_LEDE = getDefaults('home').hero.lede

test('CMS: draf tidak terlihat publik, terbit terlihat, revisi lama bisa dipulihkan', async ({
  page,
}) => {
  await mockApi(page)
  await page.route('**/api/members', (route) => route.fulfill({ json: { data: [] } }))
  await page.route('**/api/projects*', (route) =>
    route.fulfill({ json: { data: [], meta: { total: 0 } } }),
  )
  const store = await mockPages(page)

  const lede = page.getByLabel('Kalimat pembuka')
  const status = page.locator('.editor-bar')
  const dialog = page.getByRole('dialog')
  const publicLede = async () => {
    await page.goto('/')
    const hero = page.locator('.intro')
    await expect(hero).toBeVisible()
    return hero
  }
  const openEditor = async () => {
    await page.goto('/admin/pages/home')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Beranda')
  }
  const publish = async () => {
    await page.getByRole('button', { name: 'Terbitkan' }).click()
    await dialog.getByRole('button', { name: 'Terbitkan' }).click()
    await expect(page.getByText('Beranda diterbitkan.').last()).toBeVisible()
    await expect(dialog).toHaveCount(0)
  }

  await test.step('login admin lalu buka editor Beranda', async () => {
    await page.goto('/admin/pages/home')
    await expect(page).toHaveURL(/\/login\?redirect=/)
    await page.getByLabel('Email').fill(ADMIN.email)
    await page.getByLabel('Kata sandi', { exact: true }).fill(ADMIN.password)
    await page.getByRole('button', { name: 'Masuk' }).click()
    await expect(page).toHaveURL('/admin/pages/home')
    await expect(lede).toHaveValue(DEFAULT_LEDE)
  })

  await test.step('simpan draf: pengunjung belum melihat perubahan', async () => {
    await lede.fill('Pembuka versi satu.')
    await page.getByRole('button', { name: 'Simpan draf' }).click()
    await expect(status.getByText('Ada draf belum terbit')).toBeVisible()
    expect(store.home.draft).toEqual({ hero: { lede: 'Pembuka versi satu.' } })

    const hero = await publicLede()
    await expect(hero).toContainText(DEFAULT_LEDE)
    await expect(hero).not.toContainText('Pembuka versi satu.')
  })

  await test.step('terbitkan: pengunjung melihat versi baru', async () => {
    await openEditor()
    await expect(lede).toHaveValue('Pembuka versi satu.')
    await publish()
    await expect(status.getByText('Terbit', { exact: true })).toBeVisible()
    await expect(await publicLede()).toContainText('Pembuka versi satu.')
  })

  await test.step('terbitkan versi kedua', async () => {
    await openEditor()
    await lede.fill('Pembuka versi dua.')
    await publish()
    await expect(await publicLede()).toContainText('Pembuka versi dua.')
  })

  await test.step('pulihkan revisi sebelumnya ke draf: publik masih versi dua', async () => {
    await openEditor()
    await menuAction(page, 'Aksi lain', 'Riwayat')
    const panel = page.getByRole('dialog', { name: 'Riwayat revisi' })
    await expect(panel.getByRole('listitem')).toHaveCount(2)
    await expect(panel.getByRole('listitem').first()).toContainText('Sedang terbit')
    await panel.getByRole('button', { name: 'Pulihkan revisi 1 ke draf' }).click()

    await expect(lede).toHaveValue('Pembuka versi satu.')
    await expect(page.getByRole('button', { name: 'Urungkan' })).toBeVisible()
    await expect(status.getByText('Ada draf belum terbit')).toBeVisible()
    await expect(await publicLede()).toContainText('Pembuka versi dua.')
  })

  await test.step('terbitkan hasil pemulihan: publik kembali ke versi satu', async () => {
    await openEditor()
    await expect(lede).toHaveValue('Pembuka versi satu.')
    await publish()
    await expect(await publicLede()).toContainText('Pembuka versi satu.')

    await openEditor()
    await menuAction(page, 'Aksi lain', 'Riwayat')
    await expect(
      page.getByRole('dialog', { name: 'Riwayat revisi' }).getByRole('listitem'),
    ).toHaveCount(3)
  })
})
