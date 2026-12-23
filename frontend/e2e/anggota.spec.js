import { test, expect } from '@playwright/test'
import { VALID_TOKEN, seedSession } from './support/mock-api.js'
import { menuAction, openSection } from './support/panel.js'

const MEMBERS = [
  {
    id: 1,
    slug: 'fathin',
    name: 'Fathin Abrar',
    role: 'Fullstack Developer',
    role_key: 'fullstack',
    bio: 'Menyambungkan Vue dan Laravel.',
    about: 'Fathin memegang fondasi aplikasi.',
    city: 'Bandung',
    email: 'fathin@3s-studio.test',
    tone: 'lime',
    available: true,
    sort_order: 0,
    project_count: 1,
    skills: [
      { name: 'Vue.js', level: 88 },
      { name: 'Laravel', level: 82 },
    ],
    socials: { github: 'codebetterthanyesterday' },
    experiences: [
      {
        id: 1,
        period: '2026',
        title: 'Fullstack Developer',
        org: "3's Studio",
        description: 'Membangun fondasi web portofolio.',
      },
    ],
    projects: [
      {
        id: 10,
        slug: 'gatra-tiket',
        title: 'Gatra Tiket',
        summary: 'Platform tiket acara komunitas.',
        category: 'Web App',
        year: 2026,
        tone: 'blue',
        featured: true,
        stack: ['Vue 3', 'Laravel'],
        members: [{ slug: 'fathin', name: 'Fathin Abrar', tone: 'lime' }],
      },
    ],
  },
  {
    id: 2,
    slug: 'yudi',
    name: 'Yudi Pratama',
    role: 'UI/UX Designer',
    role_key: 'uiux',
    bio: 'Merancang tampilan yang jelas.',
    about: 'Fokus di sistem desain.',
    city: 'Bandung',
    tone: 'blue',
    available: false,
    sort_order: 1,
    project_count: 0,
    skills: [{ name: 'Figma', level: 85 }],
    socials: {},
    experiences: [],
    projects: [],
  },
]

async function mockTeamApi(page) {
  let state = structuredClone(MEMBERS)
  const deletedIds = []

  await page.route('**/api/**', async (route) => {
    const req = route.request()
    const path = new URL(req.url()).pathname.replace(/^\/api/, '')
    const method = req.method()

    const fulfill = (status, body) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: body === undefined ? '' : JSON.stringify(body),
      })

    if (method === 'GET' && path === '/members') {
      return fulfill(200, { data: state })
    }
    if (method === 'GET' && path.startsWith('/members/')) {
      const slug = path.replace('/members/', '')
      const found = state.find((m) => m.slug === slug)
      return found
        ? fulfill(200, { data: found })
        : fulfill(404, { message: 'Anggota tidak ditemukan.' })
    }
    if (method === 'GET' && path === '/projects') {
      return fulfill(200, { data: [], meta: { total: 0 } })
    }

    const authorized = req.headers()['authorization'] === `Bearer ${VALID_TOKEN}`
    if (!authorized) return fulfill(401, { message: 'Unauthenticated.' })

    if (method === 'GET' && path === '/admin/me') {
      return fulfill(200, { data: { id: 1, name: 'Admin', email: 'admin@portofolio.test' } })
    }
    if (method === 'GET' && path === '/admin/members') {
      return fulfill(200, { data: state })
    }
    if (method === 'DELETE' && path.startsWith('/admin/members/')) {
      const id = Number(path.replace('/admin/members/', ''))
      deletedIds.push(id)
      state = state.filter((member) => member.id !== id)
      return route.fulfill({ status: 204 })
    }
    if (method === 'PATCH' && path === '/admin/members/reorder') {
      const { ids } = req.postDataJSON()
      state = ids.map((id, i) => ({ ...state.find((m) => m.id === id), sort_order: i }))
      return fulfill(200, { data: state })
    }
    if (method === 'PATCH' && path.startsWith('/admin/members/')) {
      const id = Number(path.replace('/admin/members/', ''))
      const body = req.postDataJSON()
      state = state.map((m) => (m.id === id ? { ...m, available: Boolean(body.is_available) } : m))
      return fulfill(200, { data: state.find((m) => m.id === id) })
    }
    if (method === 'POST' && path === '/admin/members') {
      const body = req.postDataJSON()
      const created = {
        id: 99,
        slug: body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        ...body,
        available: Boolean(body.is_available),
        project_count: 0,
      }
      state.push(created)
      return fulfill(201, { data: created })
    }

    return fulfill(404, { message: 'Not Found' })
  })

  return { deletedIds }
}

test.describe('Epic E5: Profil Anggota Tim', () => {
  test('pencarian, filter peran, dan detail anggota dengan tab Proyek & Pengalaman', async ({
    page,
  }) => {
    await mockTeamApi(page)
    await page.goto('/team')

    await expect(page.locator('.irow')).toHaveCount(2)
    await page.getByLabel('Cari nama atau skill').fill('Figma')
    await expect(page.locator('.irow')).toHaveCount(1)
    await expect(page.locator('.irow')).toContainText('Yudi Pratama')

    await page.getByRole('button', { name: 'Hapus pencarian' }).click()
    await expect(page.locator('.irow')).toHaveCount(2)

    await page.locator('a[href="/team/fathin"]').first().click()
    await expect(page).toHaveURL(/\/team\/fathin$/)
    await expect(page.locator('h1.pname')).toContainText('Fathin')

    await page.getByRole('tab', { name: /Proyek/ }).click()
    await expect(page.getByText('Gatra Tiket')).toBeVisible()

    await page.getByRole('tab', { name: /Pengalaman/ }).click()
    await expect(page.getByRole('tabpanel').getByText("3's Studio")).toBeVisible()
  })

  test('CMS anggota: toggle ketersediaan, urutkan anggota, dan tambah anggota baru dengan pengalaman', async ({
    page,
  }) => {
    await seedSession(page, VALID_TOKEN)
    await mockTeamApi(page)
    await page.goto('/admin/members')

    await expect(page.locator('tbody tr')).toHaveCount(2)
    await expect(page.locator('tbody tr').first()).toContainText('Fathin Abrar')

    await menuAction(page, 'Aksi Yudi Pratama', 'Naikkan urutan')
    await expect(page.locator('tbody tr').first()).toContainText('Yudi Pratama')

    const toggle = page.getByRole('switch', { name: 'Ketersediaan Yudi Pratama' })
    await expect(toggle).toHaveAttribute('aria-checked', 'false')
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-checked', 'true')

    await page.getByRole('link', { name: 'Tambah anggota' }).click()
    await expect(page).toHaveURL(/\/admin\/members\/new$/)

    await page.getByLabel(/Nama lengkap/).fill('Junhaikal')
    await openSection(page, 'Pengalaman')
    await page.getByRole('button', { name: 'Tambah pengalaman' }).click()
    await page.getByLabel(/Periode/).fill('2026')
    await page.getByLabel(/Jabatan/).fill('Backend Developer')
    await page.getByLabel(/Organisasi/).fill("3's Studio")

    await page.getByRole('button', { name: 'Simpan anggota' }).click()
    await expect(page).toHaveURL(/\/admin\/members$/)
    await expect(page.locator('tbody tr')).toHaveCount(3)
  })

  test('hapus anggota lewat modal lalu Urungkan sebelum DELETE dikirim', async ({ page }) => {
    await seedSession(page, VALID_TOKEN)
    const { deletedIds } = await mockTeamApi(page)
    await page.goto('/admin/members')

    await expect(page.locator('tbody tr')).toHaveCount(2)
    await menuAction(page, 'Aksi Yudi Pratama', 'Hapus')
    const dialog = page.getByRole('dialog', { name: 'Hapus anggota ini?' })
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Hapus', exact: true }).click()

    await expect(page.locator('tbody tr')).toHaveCount(1)
    await page
      .getByRole('status')
      .filter({ hasText: 'Yudi Pratama' })
      .getByRole('button', { name: 'Urungkan' })
      .click()
    await expect(page.locator('tbody tr')).toHaveCount(2)
    await expect(page.locator('tbody tr').nth(1)).toContainText('Yudi Pratama')

    await page.waitForTimeout(6200)
    expect(deletedIds).toEqual([])
    await page.reload()
    await expect(page.locator('tbody tr')).toHaveCount(2)
  })
})
