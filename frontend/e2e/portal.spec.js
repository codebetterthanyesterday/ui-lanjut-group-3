import { test, expect } from '@playwright/test'

test('anggota menyimpan draf, menerbitkan profil dan tidak dapat membuka CMS', async ({ page }) => {
  const user = { id: 9, member_id: 5, role: 'member', name: 'Dina' }
  const profile = {
    id: 5,
    name: 'Dina',
    slug: 'dina',
    role: 'QA',
    role_key: 'qa',
    tone: 'sage',
    city: 'Semarang',
    available: true,
    version: 1,
    draft_version: 0,
    skills: [],
    experiences: [],
  }
  let draft
  const adminRequests = []
  await page.route('**/api/**', (route) => {
    const req = route.request()
    const url = new URL(req.url()).pathname
    const reply = (json) =>
      route.fulfill({
        json,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': '*',
          'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS',
        },
      })
    if (req.method() === 'OPTIONS')
      return route.fulfill({
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': 'authorization,content-type,accept',
          'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS',
        },
      })
    if (url === '/api/auth/login') return reply({ user, token: 'test-portal' })
    if (url.startsWith('/api/admin/')) {
      adminRequests.push(url)
      return route.fulfill({
        status: 403,
        json: { message: 'Akses ditolak' },
        headers: { 'Access-Control-Allow-Origin': '*' },
      })
    }
    if (url === '/api/auth/me') return reply({ data: user })
    if (url === '/api/member/dashboard')
      return reply({
        profile: { ...profile, project_count: 2 },
        experience_count: 0,
        completion: 50,
        updated_at: new Date().toISOString(),
      })
    if (url === '/api/member/profile' && req.method() === 'PUT') {
      draft = req.postDataJSON().profile
      return reply({ draft_version: ++profile.draft_version })
    }
    if (url === '/api/member/profile') return reply({ data: profile })
    if (url === '/api/member/profile/publish') {
      Object.assign(profile, draft)
      return reply({ slug: profile.slug })
    }
    if (url === '/api/members/dina') return reply({ data: profile })
    return reply({ data: [] })
  })
  await page.goto('/login')
  await page.getByLabel('Email').fill('dina@example.test')
  await page.getByLabel('Kata sandi', { exact: true }).fill('password')
  await page.getByRole('button', { name: 'Masuk' }).click()
  await expect(page).toHaveURL('/member')
  await expect(page.getByRole('heading', { name: 'Ikhtisar' })).toBeVisible()
  await expect(page.locator('.num').first()).toContainText('50%')
  const mobile = (page.viewportSize()?.width ?? 1280) <= 900
  const nav = page.locator(mobile ? '.admin-dock' : '.admin-rail .rail-nav')
  await expect(nav).toBeVisible()
  await expect(nav.locator('a')).toHaveCount(mobile ? 4 : 6)
  await expect(nav.locator('a.active')).toHaveText('Ikhtisar')
  await expect(nav.locator('a[href="/member/profile"]')).toBeVisible()
  await expect(page.locator('.admin-layout a[href^="/admin"]')).toHaveCount(0)
  expect(adminRequests).toEqual([])
  // Akses langsung ke area admin harus dialihkan oleh guard.
  await page.goto('/admin/members')
  await expect(page).toHaveURL('/member')
  await page.getByRole('link', { name: 'Ubah profil' }).click()
  await expect(nav.locator('a.active')).toHaveAttribute('href', '/member/profile')
  await page.getByRole('textbox', { name: /Kota/ }).fill('Surabaya')
  await expect(page.getByText('Draf tersimpan')).toBeVisible()
  expect(profile.city).toBe('Semarang')
  expect(draft.city).toBe('Surabaya')
  await page.getByRole('button', { name: 'Terbitkan', exact: true }).click()
  await expect(page).toHaveURL('/team/dina')
  expect(profile.city).toBe('Surabaya')
})
