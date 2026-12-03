import { test, expect } from '@playwright/test'

const MEMBERS = [
  { slug: 'fathin', name: 'Fathin Abrar', role: 'Frontend', tone: 'sage', available: true },
  { slug: 'yudi', name: 'Yudi Pratama', role: 'UI Designer', tone: 'blue', available: true },
  { slug: 'adam', name: 'Adam Malik', role: 'Backend', tone: 'lime', available: false },
]

// API publik ditiru agar Beranda cukup panjang untuk diuji posisi scroll-nya.
async function mockPublicApi(page) {
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^\/api/, '')
    const body = path === '/members' ? { data: MEMBERS } : { data: [], meta: { total: 0 } }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(body),
    })
  })
}

const scrollY = (page) => page.evaluate(() => Math.round(window.scrollY))

test.describe('Transisi antarhalaman', () => {
  test('tirai warna tampil, halaman baru mulai dari atas, Back kembali ke posisi semula', async ({
    page,
  }) => {
    await mockPublicApi(page)
    await page.goto('/')
    await expect(page.locator('a[href="/team/fathin"]').first()).toBeAttached()

    await page.evaluate(() => window.scrollTo(0, 400))
    await expect.poll(() => scrollY(page)).toBe(400)

    // Tautan navigasi yang selalu terlihat: navbar di desktop, dock di HP.
    await page.locator('.navlinks a[href="/team"]:visible, .dock a[href="/team"]:visible').click()

    const wipe = page.locator('.wipe')
    await expect(wipe).toHaveText('Tim')
    await expect(wipe).toHaveClass(/fwd/)
    await expect(page).toHaveURL(/\/team$/)
    await expect.poll(() => scrollY(page)).toBe(0)
    await expect(wipe).toHaveCount(0)

    await page.goBack()
    await expect(page.locator('.wipe')).toHaveClass(/back/)
    await expect.poll(() => scrollY(page)).toBe(400)
  })

  test('profil anggota memakai nama depan anggota pada tirai', async ({ page }) => {
    await mockPublicApi(page)
    await page.goto('/team')
    await page.locator('a[href="/team/yudi"]:visible').first().click()

    await expect(page.locator('.wipe')).toHaveText('Yudi')
    await expect(page).toHaveURL(/\/team\/yudi$/)
  })
})
