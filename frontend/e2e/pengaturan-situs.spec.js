import { expect, test } from '@playwright/test'
import { mockApi, seedSession, VALID_TOKEN } from './support/mock-api'
import { mockPages } from './support/mock-pages'

// Pengaturan situs (E2-08) sekarang bagian dari Tampilan situs > Global (E9-12).
// Alurnya tetap: admin mengubah kontak & media sosial, lalu situs publik ikut berubah,
// tetapi baru setelah draf diterbitkan.
test('admin menyimpan pengaturan dan perubahan tampil di halaman publik', async ({ page }) => {
  await mockApi(page)
  await seedSession(page, VALID_TOKEN)
  await page.route('**/api/members', (route) => route.fulfill({ json: { data: [] } }))
  await page.route('**/api/projects*', (route) =>
    route.fulfill({ json: { data: [], meta: { total: 0 } } }),
  )
  await page.route('**/api/features', (route) =>
    route.fulfill({ json: { data: { presentation: false } } }),
  )
  await mockPages(page, {
    validate: (key, content) =>
      content.contact?.email === 'email-salah' ? { 'contact.email': ['Email tidak valid.'] } : null,
  })

  // Halaman Pengaturan menunjukkan jalan ke editor Global.
  await page.goto('/admin/settings')
  await page.getByRole('link', { name: /Identitas, kontak, dan media sosial/ }).click()
  await expect(page).toHaveURL('/admin/pages/global')

  await page.getByRole('button', { name: 'Buka semua' }).click()
  await page.getByLabel('GitHub', { exact: true }).fill('https://github.com/example')
  await page.getByLabel('Email kontak').fill('email-salah')
  await page.getByRole('button', { name: 'Simpan draf' }).click()
  await expect(page.getByText('Email tidak valid.')).toBeVisible()
  await expect(page.getByLabel('Email kontak')).toHaveAttribute('aria-invalid', 'true')

  await page.getByLabel('Email kontak').fill('halo@example.test')
  await page.getByRole('button', { name: 'Simpan draf' }).click()
  await expect(page.getByText('Draf disimpan.')).toBeVisible()

  // Draf belum terlihat pengunjung.
  await page.goto('/')
  const footer = page.locator('footer')
  await expect(footer.getByText('halo@example.test')).toHaveCount(0)

  await page.goto('/admin/pages/global')
  await page.getByRole('button', { name: 'Terbitkan' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Terbitkan' }).click()
  await expect(page.getByText('Global diterbitkan.')).toBeVisible()

  await page.goto('/')
  await expect(footer.getByText('halo@example.test')).toBeVisible()
  await expect(footer.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
    'href',
    'https://github.com/example',
  )
})
