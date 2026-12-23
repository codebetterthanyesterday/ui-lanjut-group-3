import { test, expect } from '@playwright/test'
import { seedSession } from './support/mock-api.js'

test('pustaka anggota: drop, validasi, unggah, filter, hapus dan tema glass', async ({ page }) => {
  const user = { id: 9, member_id: 5, role: 'member', name: 'Dina' }
  const stored = []
  const posts = []
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization,content-type,accept',
    'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
  }
  await seedSession(page, 'test-portal', '2099-01-01T00:00:00Z')
  await page.route('**/api/**', async (route) => {
    const method = route.request().method()
    const { pathname: path, searchParams } = new URL(route.request().url())
    const reply = (json, status = 200) => route.fulfill({ status, json, headers })
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (path === '/api/auth/me') return reply({ data: user })
    if (path === '/api/member/media' && method === 'POST') {
      const body = route.request().postData()
      const name = body.match(/filename="([^"]+)"/)?.[1]
      posts.push(name)
      const data = {
        id: posts.length,
        url: '/media/' + posts.length,
        original_name: name,
        mime_type: name.endsWith('.pdf') ? 'application/pdf' : 'image/png',
        size: 1000,
      }
      stored.unshift(data)
      return reply({ data }, 201)
    }
    if (path === '/api/member/media') {
      const type = searchParams.get('type')
      const isPdf = (item) => item.mime_type === 'application/pdf'
      const rows = stored.filter((item) => !type || isPdf(item) === (type === 'pdf'))
      return reply({ data: rows, meta: { total: rows.length, last_page: 1 } })
    }
    if (path.startsWith('/api/member/media/') && method === 'DELETE') {
      const index = stored.findIndex((item) => path.endsWith('/' + item.id))
      stored.splice(index, 1)
      return route.fulfill({ status: 204, headers })
    }
    if (path.startsWith('/api/admin/')) return reply({ message: 'Akses ditolak' }, 403)
    return reply({ data: [] })
  })
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/member/media')
  await expect(page.getByRole('heading', { name: 'Media', exact: true })).toBeVisible()
  const mobile = page.viewportSize().width <= 900
  const glass = page.locator(mobile ? '.admin-dock' : '.admin-rail')
  await expect(glass).toHaveCSS('backdrop-filter', /blur/)
  const lightBackground = await glass.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  )
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect
    .poll(() => glass.evaluate((element) => getComputedStyle(element).backgroundColor))
    .not.toBe(lightBackground)
  const zone = page.locator('.dropzone')
  const transfer = await page.evaluateHandle(() => {
    const dt = new DataTransfer()
    dt.items.add(new File(['test'], 'cv.pdf', { type: 'application/pdf' }))
    dt.items.add(new File(['test'], 'tidak-valid.exe', { type: 'application/octet-stream' }))
    return dt
  })
  await zone.dispatchEvent('dragenter', { dataTransfer: transfer })
  await expect(zone).toHaveClass(/dragging/)
  await zone.dispatchEvent('drop', { dataTransfer: transfer })
  await expect(zone).not.toHaveClass(/dragging/)
  await expect(page.getByRole('alert')).toContainText('format tidak didukung')
  // Pemilih file (termasuk perangkat sentuh) memakai antrean yang sama.
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from('test') })
  await expect(page.locator('.queue-row')).toHaveCount(2)
  expect(posts).toEqual([])
  await page.getByRole('button', { name: 'Unggah 2 berkas' }).click()
  await expect(page.locator('.queue-row.done')).toHaveCount(2)
  await expect(page.locator('.media-card')).toHaveCount(2)
  expect(posts).toEqual(['cv.pdf', 'foto.png'])
  await page.getByRole('button', { name: 'Filter' }).click()
  await page.getByLabel('Jenis media').selectOption('pdf')
  await expect(page.locator('.media-card')).toHaveCount(1)
  await page.getByRole('button', { name: 'Hapus cv.pdf' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Hapus', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByLabel('Jenis media').selectOption('')
  await expect(page.locator('.media-card')).toHaveCount(1)
  await expect(page.locator('.media-card')).toContainText('foto.png')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
