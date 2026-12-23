import { expect, test } from '@playwright/test'
import { seedSession, VALID_TOKEN } from './support/mock-api.js'
import { MEMBERS } from './support/mock-members.js'

/**
 * Fitur desktop harus tetap ada di HP. Tiap tes di sini menjaga satu hal yang dulu hilang
 * atau tidak bisa dipakai di layar kecil. Desktop dilewati: fitur yang sama diuji spec lain.
 */
test.skip(({ isMobile }) => !isMobile, 'Khusus layar sentuh')

const member = { ...MEMBERS[0], available: true, cv_url: 'http://localhost:8000/api/members/x/cv' }
const members = [member, ...MEMBERS.slice(1)]
const projects = [
  { id: 1, title: 'Gatra Tiket: Platform Tiket Acara Komunitas', featured: true },
  { id: 2, title: 'Pantau Banjir', featured: false },
].map((p) => ({
  ...p,
  slug: `proyek-${p.id}`,
  category: 'Web App',
  category_slug: 'web-app',
  year: 2026,
  tone: 'blue',
  status: 'published',
  stack: ['Vue'],
  members: [],
}))
const contributions = projects.map((p) => ({
  id: p.id,
  title: p.title,
  contribution: 'Frontend',
  visible: true,
  personal_featured: p.featured,
  personal_order: p.id,
}))

/** API tiruan satu pintu; `role` menentukan panel yang bisa dibuka. */
async function setup(page, role) {
  const patches = []
  if (role) await seedSession(page, VALID_TOKEN)
  await page.route('**/api/**', (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname.replace(/^\/api/, '')
    const reply = (json) => route.fulfill({ json })
    if (request.method() === 'PATCH') {
      const body = request.postDataJSON()
      patches.push({ path, body })
      const project = projects.find((p) => path.endsWith(`/projects/${p.id}`))
      return reply({ data: { ...project, featured: body.is_featured } })
    }
    if (path === '/auth/me')
      return reply({
        data: { id: 1, name: 'Fathin', role, member_id: role === 'member' ? member.id : null },
      })
    if (path === '/members') return reply({ data: members })
    if (path === `/members/${member.slug}`) return reply({ data: member })
    if (path === '/projects' || path === '/admin/projects')
      return reply({
        data: projects,
        meta: { total: projects.length, current_page: 1, last_page: 1 },
      })
    if (path === '/admin/pages/global') return reply({ data: { key: 'global', status: 'default' } })
    if (path === '/member/projects') return reply({ projects: contributions, proposals: [] })
    if (path === '/member/dashboard') return reply({ profile: member })
    if (path === '/member/profile') return reply({ data: member })
    if (path.startsWith('/pages/')) return reply({ data: { content: {} } })
    return reply({ data: [] })
  })
  return patches
}

/** Tidak boleh ada halaman yang bisa digeser ke samping. */
async function expectNoSideScroll(page) {
  const extra = () =>
    page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  await expect.poll(extra).toBeLessThanOrEqual(0)
}

test('Lainnya di dock memuat Tentang, semua anggota, dan masuk admin', async ({ page }) => {
  await setup(page)
  await page.goto('/')
  const dock = page.getByRole('navigation', { name: 'Navigasi bawah' })
  await dock.getByRole('button', { name: 'Lainnya' }).tap()
  const more = page.getByRole('dialog', { name: 'Lainnya' })
  for (const item of members)
    await expect(more.getByRole('link', { name: item.name })).toBeVisible()
  await expect(more.getByRole('link', { name: 'Masuk admin' })).toHaveAttribute('href', '/login')

  await more.getByRole('link', { name: 'Tentang' }).tap()
  await expect(page).toHaveURL('/about')
  await expect(more).toBeHidden()
  await expect(dock.locator('.active')).toHaveText('Lainnya')
})

test('navigasi HP tidak dobel: tiap tujuan hanya punya satu tempat', async ({ page }) => {
  await setup(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Lainnya' }).tap()
  await expect(page.getByRole('dialog', { name: 'Lainnya' })).toBeVisible()
  const targets = await page
    .locator('.hdr a:visible, .dock a:visible, [role="dialog"] a:visible')
    .evaluateAll((links) => links.map((a) => a.getAttribute('href')))
  // Logo dan tab Beranda sama-sama ke "/": kebiasaan umum, bukan menu kedua.
  const menu = targets.filter((href) => href !== '/')
  expect(menu).toEqual([...new Set(menu)])
  for (const path of ['/about', '/team', '/projects', '/contact', '/messages', '/login'])
    expect(menu).toContain(path)
})

test('pita anggota: ketukan pertama membuka ringkasan, kedua membuka profil', async ({ page }) => {
  await setup(page)
  await page.goto('/')
  const band = page.locator('.band').first()
  await band.tap()
  await expect(band).toHaveClass(/open/)
  await expect(band.getByRole('heading', { name: member.name })).toBeVisible()
  await expect(page).toHaveURL('/')
  await band.tap()
  await expect(page).toHaveURL(`/team/${member.slug}`)
})

test('CV anggota bisa diunduh dari HP', async ({ page }) => {
  await setup(page)
  await page.goto(`/team/${member.slug}`)
  const cv = page.getByRole('link', { name: 'Unduh CV' })
  await expect(cv).toBeVisible()
  await expect(cv).toHaveAttribute('href', member.cv_url)
})

test('admin menandai karya pilihan serta melihat kategori dan tahun', async ({ page }) => {
  const patches = await setup(page, 'admin')
  await page.goto('/admin/projects')
  const row = page.locator('tbody tr', { hasText: 'Pantau Banjir' })
  await expect(row.getByText('Web App · 2026')).toBeVisible()
  await row.getByRole('button', { name: 'Tandai Pantau Banjir sebagai pilihan' }).tap()
  await expect(page.getByText('ditandai sebagai karya pilihan')).toBeVisible()
  expect(patches).toEqual([{ path: '/admin/projects/2', body: { is_featured: true } }])
})

test('label menu di Tampilan situs cukup lebar untuk diisi', async ({ page }) => {
  await setup(page, 'admin')
  await page.goto('/admin/pages/global')
  await page.getByRole('button', { name: 'Buka semua' }).tap()
  const input = page.getByLabel('Label menu Tentang').first()
  await input.fill('Tentang kami')
  expect((await input.boundingBox()).width).toBeGreaterThan(200)
  await expectNoSideScroll(page)
})

test('pratinjau Desktop anggota memakai tata letak desktop', async ({ page }) => {
  await setup(page, 'member')
  await page.goto('/member/preview')
  await expect(page.getByRole('button', { name: 'HP' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Desktop' }).tap()
  const frame = page.getByTitle('Pratinjau profil')
  await expect.poll(() => frame.evaluate((el) => el.contentWindow.innerWidth)).toBe(1280)
  const box = await frame.boundingBox()
  expect(box.width).toBeLessThanOrEqual(page.viewportSize().width)
})

for (const width of [320, 360, 768]) {
  test(`tidak ada geser samping di lebar ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 })
    await setup(page, 'admin')
    const paths = ['/', '/about', `/contact/${member.slug}`, '/messages', '/tidak-ada']
    for (const path of [...paths, '/admin/projects', '/admin/pages', '/admin/pages/home']) {
      await page.goto(path)
      await expect(page.getByRole('heading').first()).toBeVisible()
      await expectNoSideScroll(page)
    }
  })
  test(`proyek anggota tidak melebar di ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 })
    await setup(page, 'member')
    await page.goto('/member/projects')
    await expect(page.getByText('Unggulan', { exact: true })).toBeVisible()
    await expectNoSideScroll(page)
  })
}
