import { expect, test } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import { mockApi, seedSession, VALID_TOKEN } from './support/mock-api'

const PHOTO = 'http://localhost:8000/storage/media/2026/12/foto-fathin.jpg'
const FIXTURE = fileURLToPath(new URL('./fixtures/foto-fathin.jpg', import.meta.url))

test.beforeEach(async ({ page }) => {
  await mockApi(page)
  await seedSession(page, VALID_TOKEN)
  await page.route(PHOTO, (route) => route.fulfill({ path: FIXTURE, contentType: 'image/jpeg' }))
  await page.route('**/api/admin/dashboard*', (route) => route.fulfill({ json: { data: {} } }))
})

/** Avatar di menu admin: rail kiri (desktop) atau app bar (HP). */
const menuAvatar = (page, isMobile) =>
  page.locator(isMobile ? '.admin-appbar .admin-avatar' : '.admin-rail .me .admin-avatar')

test('tanpa foto: menu admin memakai inisial nama', async ({ page, isMobile }) => {
  await page.goto('/admin/account')
  const avatar = menuAvatar(page, isMobile)
  await expect(avatar.locator('.initials')).toHaveAttribute('data-initials', 'AP')
  await expect(avatar.locator('img')).toHaveCount(0)
})

test('unggah foto di Akun lalu tampil di menu admin; lepas kembali ke inisial', async ({
  page,
  isMobile,
}) => {
  let profile = null
  await page.route('**/api/admin/media', (route) =>
    route.fulfill({ status: 201, json: { data: { id: 5, url: PHOTO, alt_text: 'Foto Admin' } } }),
  )
  await page.route('**/api/admin/profile', (route) => {
    profile = route.request().postDataJSON()
    const avatar = profile.avatar_media_id ? { id: 5, url: PHOTO, alt: 'Foto Admin' } : null
    return route.fulfill({
      json: {
        data: {
          id: 1,
          name: 'Admin Portofolio',
          email: 'admin@portofolio.test',
          avatar_media_id: profile.avatar_media_id,
          avatar,
        },
      },
    })
  })

  await page.goto('/admin/account')
  const panel = page.getByRole('region', { name: 'Foto profil' })
  await panel.getByLabel('Unggah foto Admin Portofolio').setInputFiles(FIXTURE)
  await expect(page.getByText('Foto profil disimpan.')).toBeVisible()
  expect(profile).toEqual({ avatar_media_id: 5 })

  const img = menuAvatar(page, isMobile).locator('img')
  await expect(img).toHaveAttribute('src', PHOTO)
  await expect.poll(() => img.evaluate((el) => el.complete && el.naturalWidth > 0)).toBe(true)

  await panel.getByRole('button', { name: 'Lepas foto Admin Portofolio' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Foto profil dilepas.')).toBeVisible()
  await expect(menuAvatar(page, isMobile).locator('.initials')).toHaveAttribute(
    'data-initials',
    'AP',
  )
})
