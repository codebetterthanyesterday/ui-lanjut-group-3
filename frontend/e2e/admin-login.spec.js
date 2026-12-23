import { test, expect } from '@playwright/test'
import { ADMIN, VALID_TOKEN, mockApi, seedSession } from './support/mock-api'

async function fillLogin(page, email, password) {
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Kata sandi', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Masuk' }).click()
}

test.describe('Login admin dan proteksi /admin', () => {
  test('/admin tanpa login dialihkan ke halaman login', async ({ page }) => {
    const calls = await mockApi(page)

    await page.goto('/admin')

    await expect(page).toHaveURL(/\/login\?redirect=(%2F|\/)admin$/)
    await expect(page.getByRole('heading', { name: 'Selamat datang.' })).toBeVisible()
    expect(calls.filter((call) => call.startsWith('GET /admin/'))).toEqual([])
  })

  test('login benar masuk ke Ikhtisar', async ({ page, isMobile }) => {
    const calls = await mockApi(page)
    await page.goto('/admin')

    await fillLogin(page, ADMIN.email, ADMIN.password)

    await expect(page).toHaveURL(/\/admin$/)
    await expect(page.getByRole('heading', { name: 'Ikhtisar', level: 1 })).toBeVisible()
    if (isMobile) {
      await expect(page.locator('.admin-dock a[aria-current="page"]')).toHaveAttribute(
        'aria-label',
        'Ikhtisar',
      )
    } else {
      await expect(page.locator('.rail-nav a[aria-current="page"]')).toHaveText('Ikhtisar')
    }
    expect(calls).toContain('POST /auth/login')
    expect(await page.evaluate(() => localStorage.getItem('portofolio.token'))).toBe(VALID_TOKEN)
  })

  test('kolom kosong ditolak tanpa memanggil API', async ({ page }) => {
    const calls = await mockApi(page)
    await page.goto('/admin/login')

    await page.getByRole('button', { name: 'Masuk' }).click()

    await expect(page.locator('#login-email-error')).toHaveText('Email wajib diisi.')
    await expect(page.locator('#login-password-error')).toHaveText('Kata sandi wajib diisi.')
    expect(calls).not.toContain('POST /auth/login')
  })

  test('kata sandi salah menampilkan pesan dan tetap di halaman login', async ({ page }) => {
    await mockApi(page)
    await page.goto('/admin/login')

    await fillLogin(page, ADMIN.email, 'salah-sandi')

    await expect(page.getByRole('alert')).toHaveText('Email atau kata sandi salah.')
    await expect(page).toHaveURL(/\/login/)
    expect(await page.evaluate(() => localStorage.getItem('portofolio.token'))).toBeNull()
  })

  test('setelah login kembali ke halaman tujuan (?redirect=)', async ({ page }) => {
    await mockApi(page)
    await page.goto('/admin/messages')
    await expect(page).toHaveURL(/redirect=/)

    await fillLogin(page, ADMIN.email, ADMIN.password)

    await expect(page).toHaveURL(/\/admin\/messages$/)
    await expect(page.getByRole('heading', { name: 'Pesan', level: 1 })).toBeVisible()
  })

  test('sesi tersimpan tetap masuk setelah halaman dimuat ulang', async ({ page }) => {
    const calls = await mockApi(page)
    await seedSession(page, VALID_TOKEN)

    await page.goto('/admin/projects')

    await expect(page.getByRole('heading', { name: 'Proyek', level: 1 })).toBeVisible()
    expect(calls).toContain('GET /admin/me')
  })

  test('token ditolak server kembali ke login', async ({ page }) => {
    await mockApi(page)
    await seedSession(page, '9|token-dicabut')

    await page.goto('/admin/media')

    await expect(page).toHaveURL(/\/login\?redirect=/)
  })

  test('token yang lewat masa berlaku kembali ke login tanpa memanggil API', async ({ page }) => {
    const calls = await mockApi(page)
    await seedSession(page, VALID_TOKEN, '2020-01-01T00:00:00Z')

    await page.goto('/admin')

    await expect(page).toHaveURL(/\/login/)
    expect(calls.filter((call) => call.startsWith('GET /admin/'))).toEqual([])
  })

  test('keluar lewat modal konfirmasi mengakhiri sesi dan /admin kembali terkunci', async ({
    page,
    isMobile,
  }) => {
    const calls = await mockApi(page)
    await page.goto('/admin/login')
    await fillLogin(page, ADMIN.email, ADMIN.password)
    await expect(page).toHaveURL(/\/admin$/)

    await page.getByRole('button', { name: isMobile ? 'Lainnya' : 'Menu akun' }).click()
    await page.getByRole('button', { name: 'Keluar', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Keluar dari dashboard?' })
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Keluar' }).click()
    await expect(page.getByText('Kamu sudah keluar')).toBeVisible()

    await expect(page).toHaveURL(/\/login$/)
    expect(calls).toContain('POST /admin/logout')

    await page.goto('/admin')
    await expect(page).toHaveURL(/\/login\?redirect=/)
  })
})
