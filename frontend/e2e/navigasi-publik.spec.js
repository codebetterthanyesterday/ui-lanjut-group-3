import { expect, test } from '@playwright/test'

const member = {
  slug: 'yudi',
  name: 'Yudi Pratama',
  role: 'UI Designer',
  tone: 'blue',
  available: true,
}

test.beforeEach(async ({ page }) => {
  await page.route('**/api/members', (route) => route.fulfill({ json: { data: [member] } }))
  await page.route('**/api/members/yudi', (route) => route.fulfill({ json: { data: member } }))
  await page.route('**/api/projects*', (route) =>
    route.fulfill({ json: { data: [], meta: { total: 0 } } }),
  )
})

test('menu publik mengarahkan ke halaman yang benar', async ({ page, isMobile }) => {
  await page.goto('/')
  const nav = page.getByRole('navigation', {
    name: isMobile ? 'Navigasi bawah' : 'Navigasi utama',
  })

  const destinations = [
    ['Tim', '/team'],
    ['Karya', '/projects'],
    ['Kontak', '/contact'],
  ]
  if (!isMobile) destinations.unshift(['Tentang', '/about'])

  for (const [label, path] of destinations) {
    await nav.getByRole('link', { name: new RegExp('^' + label) }).click()
    await expect(page).toHaveURL(path)
  }

  const home = isMobile
    ? nav.getByRole('link', { name: 'Beranda', exact: true })
    : page.getByRole('banner').locator('a[href="/"]')
  await home.click()
  await expect(page).toHaveURL('/')
})

test('dropdown Tim desktop membuka profil anggota', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Dropdown Tim hanya tampil di desktop')
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Navigasi utama' })
  await nav.getByRole('link', { name: /^Tim/ }).hover()
  await nav.getByRole('link', { name: /Yudi Pratama/ }).click()
  await expect(page).toHaveURL('/team/yudi')
})

test('pilihan tema tetap setelah halaman dimuat ulang', async ({ page }) => {
  await page.goto('/')
  const toggle = page.getByRole('banner').getByRole('button', { name: /^Tema:/ })

  await expect(toggle).toHaveAccessibleName('Tema: Sistem. Klik untuk ganti')
  await toggle.click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await toggle.click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(toggle).toHaveAccessibleName('Tema: Gelap. Klik untuk ganti')
})

test('alamat tidak dikenal menampilkan halaman 404 dan tautan kembali', async ({ page }) => {
  await page.goto('/alamat-yang-tidak-ada')
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { name: 'Halaman tidak ditemukan' })).toBeVisible()
  await expect(main.getByText('404', { exact: true })).toBeVisible()
  await main.getByRole('link', { name: 'Ke beranda' }).click()
  await expect(page).toHaveURL('/')
})
