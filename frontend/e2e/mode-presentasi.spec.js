import { expect, test } from '@playwright/test'
import { mockApi, seedSession, VALID_TOKEN } from './support/mock-api'
import { mockMembers } from './support/mock-members'
import { mockProjects } from './support/mock-projects'

// Mode presentasi: fitur dinyalakan admin di Pengaturan, lalu tombolnya membuka panduan,
// komponen penilaian, dan peta modul di samping halaman.

/** Server tiruan yang mengingat sakelar fitur, seperti tabel features di Laravel. */
async function setup(page, { enabled = false } = {}) {
  let presentation = enabled
  await mockApi(page)
  await mockMembers(page)
  await mockProjects(page)
  await page.route('**/api/features', (route) =>
    route.fulfill({ json: { data: { presentation } } }),
  )
  await page.route('**/api/admin/features', (route) => {
    presentation = route.request().postDataJSON().presentation
    return route.fulfill({ json: { data: { presentation } } })
  })
}

const panel = (page) => page.getByRole('complementary', { name: 'Mode presentasi' })
const toggle = (page) => page.getByRole('switch', { name: 'Mode presentasi' })

/** Nyalakan dari header. Di HP panel mulai sebagai bilah kecil, jadi dibuka dulu. */
async function start(page) {
  await toggle(page).click()
  const bar = page.locator('.p-bar')
  await expect(panel(page).or(bar)).toBeVisible()
  if (await bar.isVisible()) await bar.click()
  await expect(panel(page)).toBeVisible()
}

test('admin menyalakan dan mematikan fitur di Pengaturan', async ({ page }) => {
  await setup(page)
  await seedSession(page, VALID_TOKEN)

  await page.goto('/')
  await expect(page.getByRole('banner')).toBeVisible()
  await expect(toggle(page)).toHaveCount(0)

  await page.goto('/admin/settings')
  const setting = page.locator('.settings').getByRole('switch', { name: 'Mode presentasi' })
  await setting.click()
  await expect(setting).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByText('Mode presentasi tersedia.')).toBeVisible()

  await page.goto('/')
  await start(page)

  await page.goto('/admin/settings')
  if (await panel(page).isVisible()) await page.getByRole('button', { name: 'Kecilkan' }).click()
  await setting.click()
  await expect(setting).toHaveAttribute('aria-checked', 'false')
  await expect(page.locator('.p-panel, .p-bar, .pin')).toHaveCount(0)

  await page.goto('/')
  await expect(page.getByRole('banner')).toBeVisible()
  await expect(toggle(page)).toHaveCount(0)
})

test('panel memuat panduan, penilaian, dan peta modul', async ({ page }) => {
  await setup(page, { enabled: true })
  await page.goto('/')
  await start(page)

  await expect(panel(page).getByRole('heading', { name: 'Pembuka' })).toBeVisible()
  await panel(page).getByRole('button', { name: 'Fondasi proyek' }).last().click()
  await expect(panel(page).getByRole('heading', { name: 'Fondasi proyek' })).toBeVisible()

  await panel(page).getByRole('tab', { name: 'Penilaian' }).click()
  for (const name of ['modul, 50', 'Testing, 10', 'Presentasi, 20', 'Team, 20']) {
    await expect(panel(page).getByRole('button', { name: new RegExp(name) })).toBeVisible()
  }

  await panel(page).getByRole('tab', { name: 'Peta modul' }).click()
  await panel(page)
    .getByRole('button', { name: /^Semua/ })
    .click()
  await expect(panel(page).getByRole('article')).toHaveCount(34)
})

test('materi di peta membuka halamannya dan membingkai elemennya', async ({ page }) => {
  await setup(page, { enabled: true })
  await page.goto('/')
  await start(page)
  await panel(page).getByRole('tab', { name: 'Peta modul' }).click()
  await panel(page).getByRole('button', { name: 'Modul 2', exact: true }).click()
  await panel(page).getByRole('button', { name: 'Grid adaptif berisi kartu' }).click()
  await panel(page).getByRole('button', { name: 'Tunjukkan di aplikasi' }).click()

  await expect(page).toHaveURL('/projects')
  await expect(page.locator('.ring')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Modul 2: Grid adaptif/ })).toBeVisible()
})

test('simulasi API gagal lalu pulih lewat Coba lagi', async ({ page }) => {
  await setup(page, { enabled: true })
  await page.goto('/team')
  await start(page)
  const show = async () => {
    if (!(await panel(page).isVisible())) await page.locator('.p-bar').click()
  }
  await panel(page).getByRole('button', { name: 'Langkah 8: Data dari API' }).click()

  await panel(page).getByRole('button', { name: 'Gagal' }).click()
  const retry = page.getByRole('main').getByRole('button', { name: 'Coba lagi' })
  await expect(retry).toBeVisible()

  await show()
  await panel(page).getByRole('button', { name: 'Normal' }).click()
  await retry.click()
  await expect(page.getByRole('main').getByText('Yudi').first()).toBeVisible()

  // Simulasi tidak terbawa ke halaman lain.
  await show()
  await panel(page).getByRole('button', { name: 'Gagal' }).click()
  await expect(retry).toBeVisible()
  await show()
  await panel(page).getByRole('tab', { name: 'Peta modul' }).click()
  await panel(page).getByRole('button', { name: 'Modul 3', exact: true }).click()
  await panel(page).getByRole('button', { name: 'Props dari induk ke anak' }).click()
  await panel(page).getByRole('button', { name: 'Tunjukkan di aplikasi' }).click()
  await expect(page).toHaveURL('/projects')
  await expect(page.locator('.ring')).toBeVisible()
})

test('Shift+P menyalakan dan mematikan, tetapi tidak saat mengetik', async ({ page, isMobile }) => {
  test.skip(isMobile, 'khusus keyboard')
  await setup(page, { enabled: true })
  await page.goto('/projects')
  await expect(toggle(page)).toBeVisible()

  await page.getByRole('searchbox').or(page.locator('.search input')).first().focus()
  await page.keyboard.press('Shift+P')
  await expect(panel(page)).toHaveCount(0)

  await page.locator('.search input').first().blur()
  await page.keyboard.press('Shift+P')
  await expect(panel(page)).toBeVisible()
  await page.keyboard.press('Shift+P')
  await expect(panel(page)).toHaveCount(0)
})
