import { expect, test } from '@playwright/test'

/** Halaman Tentang: tangga cara kerja dan garis waktu. Cara kerja memakai konten bawaan, garis waktu diisi dari CMS. */
const TIMELINE = [
  { year: '2024', title: 'Awal', text: '' },
  { year: '2025', title: 'Tengah', text: '' },
  { year: '2026', title: 'Kini', text: '' },
]

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/api/**', (route) => route.fulfill({ status: 404, json: {} }))
  await page.route('**/api/pages/about', (route) =>
    route.fulfill({
      json: { data: { key: 'about', content: { timeline: { items: TIMELINE } } } },
    }),
  )
  await page.goto('/about')
})

test('anak tangga yang dipilih membuka penjelasannya', async ({ page }) => {
  const steps = page.locator('.steps .step')
  await steps.nth(2).getByRole('button').click()

  await expect(steps.nth(2).getByRole('button')).toHaveAttribute('aria-expanded', 'true')
  await expect(steps.nth(2).locator('p')).toBeVisible()
  await expect(steps.nth(0).locator('p')).toBeHidden()

  await page.keyboard.press('ArrowRight')
  await expect(steps.nth(3).getByRole('button')).toBeFocused()
  await expect(steps.nth(3).locator('p')).toBeVisible()
})

test('garis waktu bisa diklik dan digeser', async ({ page, isMobile }) => {
  const years = page.locator('.years .yr-i')
  await years.nth(1).getByRole('button').click()
  await expect(years.nth(1)).toHaveClass(/\bon\b/)

  if (!isMobile) {
    const first = await years.first().boundingBox()
    const last = await years.last().boundingBox()
    await page.mouse.move(first.x + 20, first.y + 24)
    await page.mouse.down()
    await expect(years.first()).toHaveClass(/\bon\b/)
    await page.mouse.move(last.x + last.width - 10, last.y + 24, { steps: 8 })
    await page.mouse.up()
    await expect(years.last()).toHaveClass(/\bon\b/)
  }

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
})
