import { test, expect } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import { readFile } from 'node:fs/promises'
import { seedSession } from '../support/mock-api.js'
import { MEMBERS } from '../support/mock-members.js'

const fixture = (name) => fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url))
const ASSET_URL = 'http://localhost:8000/storage/media/2026/12'
const DATE = '2026-12-20T09:00:00+07:00'
const profile = {
  ...MEMBERS[0],
  version: 1,
  draft_version: 0,
  has_draft: false,
  project_count: 3,
  email: 'anggota@portofolio.test',
  experiences: MEMBERS[0].experiences.slice(0, 2),
}
const media = [
  {
    id: 21,
    original_name: 'foto-profil.jpg',
    mime_type: 'image/jpeg',
    size: 245000,
    url: ASSET_URL + '/foto-fathin.jpg',
  },
  {
    id: 31,
    original_name: 'sampul-dasbor.jpg',
    mime_type: 'image/jpeg',
    size: 720000,
    url: ASSET_URL + '/sampul-dasbor.jpg',
  },
  {
    id: 32,
    original_name: 'logo-studio.png',
    mime_type: 'image/png',
    size: 96000,
    url: ASSET_URL + '/logo-gatra.png',
  },
  {
    id: 33,
    original_name: 'CV-Portofolio.pdf',
    mime_type: 'application/pdf',
    size: 490000,
    url: ASSET_URL + '/cv.pdf',
  },
]

const accessFixture = {
  account: { email: profile.email, active: true, role: 'member', last_login_at: DATE },
  invitation: null,
  proposals: [
    {
      id: 7,
      title: 'Portofolio interaktif',
      summary: 'Eksplorasi antarmuka portofolio tim.',
      status: 'converted',
    },
  ],
  activity: [
    { id: 1, action: 'Akun diaktifkan', created_at: DATE },
    { id: 2, action: 'Undangan dikirim', created_at: DATE },
  ],
  history: [{ id: 9, created_at: DATE }],
}

const dashboard = {
  members: { total: MEMBERS.length, available: 5, busy: 1, items: MEMBERS },
  projects: {
    total: 7,
    published: 6,
    draft: 1,
    archived: 0,
    featured: 3,
    by_category: [
      { name: 'Web App', slug: 'web-app', count: 3 },
      { name: 'Mobile', slug: 'mobile', count: 2 },
      { name: 'UI/UX', slug: 'ui-ux', count: 1 },
    ],
  },
  messages: {
    total: 4,
    unread: 2,
    read: 1,
    replied: 1,
    recent: [
      {
        id: 1,
        reference: 'MSG-26-0001',
        name: 'Laras Wijaya',
        body: 'Ingin berdiskusi tentang website kedai kopi.',
        status: 'sent',
        created_at: DATE,
      },
    ],
  },
  attention: {
    unread_messages: 2,
    unreplied_messages: 3,
    draft_projects: 1,
    pending_reviews: 2,
    busy_members: 1,
  },
  activity: [
    {
      id: 'message-1',
      type: 'message',
      title: 'Pesan dari Laras Wijaya',
      subtitle: 'Website · MSG-26-0001',
      status: 'sent',
      at: DATE,
    },
  ],
}

/** Seluruh API ditiru, sehingga pengambilan screenshot tidak mengubah data Laravel. */
async function setup(page, role, theme) {
  const user =
    role === 'admin'
      ? { id: 1, role: 'admin', member_id: 1, name: 'Admin Studio', email: 'admin@portofolio.test' }
      : {
          id: 9,
          role: 'member',
          member_id: profile.id,
          name: profile.name,
          email: 'anggota@portofolio.test',
        }
  await seedSession(page, 'visual-review-token', '2099-01-01T00:00:00Z')
  await page.addInitScript((value) => localStorage.setItem('portofolio.theme', value), theme)
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
  const state = { media: 'success', release: null, access: accessFixture }
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization,content-type,accept',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
  }
  await page.route(`${ASSET_URL}/*`, async (route) => {
    const name = new URL(route.request().url()).pathname.split('/').pop()
    if (!['foto-fathin.jpg', 'foto-yudi.jpg', 'logo-gatra.png', 'sampul-dasbor.jpg'].includes(name))
      return route.fulfill({ status: 404 })
    return route.fulfill({
      path: fixture(name),
      contentType: name.endsWith('.png') ? 'image/png' : 'image/jpeg',
    })
  })
  await page.route('**/api/**', async (route) => {
    const req = route.request()
    const path = new URL(req.url()).pathname
    const reply = (json, status = 200) => route.fulfill({ json, status, headers })
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (req.method() !== 'GET') return reply({ message: 'Visual review hanya baca' }, 405)
    if (['/api/admin/me', '/api/auth/me'].includes(path)) return reply({ data: user })
    if (path === '/api/admin/dashboard') return reply({ data: dashboard })
    if (path === '/api/admin/members/' + profile.id + '/account') return reply(state.access)
    if (path === '/api/admin/members') return reply({ data: MEMBERS })
    if (path === '/api/admin/members/' + profile.id || path === '/api/member/profile')
      return reply({ data: profile })
    if (path === '/api/member/dashboard')
      return reply({
        profile,
        completion: 85,
        experience_count: profile.experiences.length,
        updated_at: DATE,
        draft: false,
      })
    if (path === '/api/member/media') {
      if (state.media === 'loading')
        await new Promise((resolve) => {
          state.release = resolve
        })
      if (state.media === 'error')
        return reply({ message: 'Koneksi terganggu. Silakan coba lagi.' }, 503)
      return reply({ data: state.media === 'empty' ? [] : media })
    }
    if (path.startsWith('/api/admin/messages'))
      return reply({ data: [], counts: { sent: 2, all: 4 } })
    return reply({ data: [] })
  })
  return state
}

async function capture(page, testInfo, name, fullPage = false) {
  // Muat gambar yang awalnya lazy agar screenshot halaman panjang tidak kosong.
  await page.evaluate(async () => {
    await document.fonts.ready
    const imgs = [...document.images]
    for (const img of imgs) img.loading = 'eager'
    await Promise.allSettled(imgs.map((img) => img.decode()))
  })
  await page.screenshot({
    path: testInfo.outputPath(name + '.png'),
    animations: 'disabled',
    fullPage,
  })
}

for (const theme of ['light', 'dark']) {
  test(`admin ${theme}`, async ({ page }, testInfo) => {
    await setup(page, 'admin', theme)
    await page.goto('/admin')
    await expect(page.locator('.nums .num')).toHaveCount(4)
    await capture(page, testInfo, '01-admin-ikhtisar')
    await capture(page, testInfo, '02-admin-ikhtisar-full', true)

    await page.goto('/admin/members')
    await expect(page.locator('.admin-table tbody tr').first()).toBeVisible()
    await capture(page, testInfo, '03-admin-anggota', true)

    await page.goto('/admin/members/' + profile.id)
    await expect(
      page.getByRole('heading', { name: profile.name, exact: true, level: 1 }),
    ).toBeVisible()
    await capture(page, testInfo, '04-admin-editor-profil', true)
  })

  test(`akun admin ${theme}`, async ({ page }, testInfo) => {
    await setup(page, 'admin', theme)
    await page.goto('/admin/account')
    await expect(page.getByRole('heading', { name: 'Akun', level: 1 })).toBeVisible()
    const panels = page.locator('.account-grid > .account-panel')
    await expect(panels).toHaveCount(2)
    const [profilePanel, securityPanel] = await Promise.all([
      panels.nth(0).boundingBox(),
      panels.nth(1).boundingBox(),
    ])
    expect(Math.abs(profilePanel.width - securityPanel.width)).toBeLessThan(2)
    if (testInfo.project.name === 'desktop') {
      expect(Math.abs(profilePanel.y - securityPanel.y)).toBeLessThan(2)
      expect(Math.abs(profilePanel.height - securityPanel.height)).toBeLessThan(2)
      expect(securityPanel.x).toBeGreaterThan(profilePanel.x + profilePanel.width)
    } else {
      expect(Math.abs(profilePanel.x - securityPanel.x)).toBeLessThan(2)
      expect(securityPanel.y).toBeGreaterThan(profilePanel.y + profilePanel.height)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await capture(page, testInfo, '01-admin-akun', true)
    await page.getByRole('button', { name: 'Simpan kata sandi' }).click()
    await expect(page.locator('#current-password-error')).toBeVisible()
    await expect(page.locator('#new-password-error')).toBeVisible()
    await capture(page, testInfo, '02-admin-akun-validasi', true)
  })

  test(`kelola akses anggota ${theme}`, async ({ page }, testInfo) => {
    const state = await setup(page, 'admin', theme)
    await page.goto('/admin/members/' + profile.id)
    const panel = page.locator('.access-panel')
    const summary = panel.locator('.access-summary')
    await expect(summary).toBeVisible()
    await panel.screenshot({
      path: testInfo.outputPath('01-akses-tertutup.png'),
      animations: 'disabled',
    })
    await summary.click()
    await expect(panel.locator('.status-pill').first()).toHaveText('Aktif')
    await panel.screenshot({
      path: testInfo.outputPath('02-akses-aktif.png'),
      animations: 'disabled',
    })
    for (const name of ['Usulan lama', 'Aktivitas terbaru', 'Riwayat profil']) {
      await panel.locator('.access-disclosure > summary').filter({ hasText: name }).click()
    }
    await expect(panel.getByText('Portofolio interaktif', { exact: true })).toBeVisible()
    await expect(panel.getByRole('button', { name: 'Pulihkan sebagai draf' })).toBeVisible()
    await panel.screenshot({
      path: testInfo.outputPath('03-akses-rincian.png'),
      animations: 'disabled',
    })
    await panel.getByRole('button', { name: 'Nonaktifkan', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Nonaktifkan akun?' })).toBeVisible()
    await capture(page, testInfo, '04-akses-konfirmasi')
    await page.getByRole('button', { name: 'Batal', exact: true }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    state.access = {
      ...accessFixture,
      account: null,
      invitation: { email: profile.email, expires_at: DATE },
    }
    await page.reload()
    await summary.click()
    await expect(panel.getByRole('button', { name: 'Kirim ulang undangan' })).toBeVisible()
    await panel.screenshot({
      path: testInfo.outputPath('05-akses-undangan.png'),
      animations: 'disabled',
    })
    expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  })

  test(`anggota ${theme}`, async ({ page }, testInfo) => {
    const state = await setup(page, 'member', theme)
    await page.goto('/member')
    await expect(page.locator('.nums .num').first()).toBeVisible()
    await capture(page, testInfo, '01-anggota-ikhtisar')
    await capture(page, testInfo, '02-anggota-ikhtisar-full', true)

    await page.goto('/member/profile')
    await expect(
      page.getByRole('heading', { name: profile.name, exact: true, level: 1 }),
    ).toBeVisible()
    await capture(page, testInfo, '03-anggota-editor-profil', true)

    await page.goto('/member/media')
    await expect(page.locator('.media-card')).toHaveCount(media.length)
    await capture(page, testInfo, '04-media-success', true)

    const imageBytes = [...(await readFile(fixture('logo-gatra.png')))]
    const transfer = await page.evaluateHandle((bytes) => {
      const dt = new DataTransfer()
      dt.items.add(new File([new Uint8Array(bytes)], 'logo-baru.png', { type: 'image/png' }))
      dt.items.add(new File(['%PDF-1.4'], 'CV-baru.pdf', { type: 'application/pdf' }))
      return dt
    }, imageBytes)
    const zone = page.locator('.dropzone')
    await zone.dispatchEvent('dragenter', { dataTransfer: transfer })
    await expect(zone).toHaveClass(/dragging/)
    await capture(page, testInfo, '05-media-drag-active')
    await zone.dispatchEvent('drop', { dataTransfer: transfer })
    await expect(page.locator('.queue-row')).toHaveCount(2)
    await capture(page, testInfo, '06-media-antrean', true)
    await transfer.dispose()

    state.media = 'loading'
    await page.reload()
    await expect(page.locator('.ui-loading')).toBeVisible()
    await expect.poll(() => typeof state.release).toBe('function')
    try {
      await capture(page, testInfo, '07-media-loading', true)
    } finally {
      state.media = 'empty'
      state.release?.()
    }
    await expect(page.getByText('Belum ada media', { exact: true })).toBeVisible()
    await capture(page, testInfo, '08-media-empty', true)
    state.media = 'error'
    await page.reload()
    await expect(page.getByRole('button', { name: 'Coba lagi' })).toBeVisible()
    await capture(page, testInfo, '09-media-error', true)
    state.media = 'success'
    await page.getByRole('button', { name: 'Coba lagi' }).click()
    await expect(page.locator('.media-card')).toHaveCount(media.length)
    await page.getByRole('button', { name: 'Hapus CV-Portofolio.pdf' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await capture(page, testInfo, '10-media-konfirmasi-hapus')
  })
}
