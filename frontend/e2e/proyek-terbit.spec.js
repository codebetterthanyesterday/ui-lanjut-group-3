import { expect, test } from '@playwright/test'
import { mockApi, seedSession, VALID_TOKEN } from './support/mock-api.js'
import { mockMembers } from './support/mock-members.js'
import { mockProjects, PROJECTS } from './support/mock-projects.js'
import { menuAction } from './support/panel.js'

test('proyek draf hanya ada di CMS lalu muncul di katalog setelah diterbitkan', async ({
  page,
}) => {
  const project = {
    id: 71,
    slug: 'ruang-karya',
    title: 'Ruang Karya',
    summary: 'Katalog karya tim.',
    category: 'Web App',
    category_slug: 'web-app',
    year: 2026,
    tone: 'blue',
    featured: false,
    status: 'draft',
    sort_order: 1,
    stack: ['Vue'],
    members: [],
  }
  const statusChanges = []

  await seedSession(page, VALID_TOKEN)
  await page.route('**/api/**', (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname.replace(/^\/api/, '')
    const method = request.method()
    const reply = (data, status = 200) => route.fulfill({ status, json: data })

    if (method === 'GET' && path === '/projects') {
      const visible = project.status === 'published' ? [{ ...project }] : []
      return reply({ data: visible, meta: { total: visible.length } })
    }
    if (method === 'GET' && path === '/admin/projects') {
      return reply({ data: [{ ...project }], meta: { total: 1 } })
    }
    if (method === 'PATCH' && path === '/admin/projects/71') {
      const { status } = request.postDataJSON()
      statusChanges.push(status)
      project.status = status
      return reply({ data: { ...project } })
    }
    if (method === 'GET' && ['/auth/me', '/admin/me'].includes(path)) {
      return reply({ data: { id: 1, name: 'Admin', role: 'admin' } })
    }
    if (method === 'GET' && path.startsWith('/pages/')) {
      return reply({ data: { content: {} } })
    }
    if (method === 'GET' && path === '/members') return reply({ data: [] })
    return reply({ data: [] })
  })

  await page.goto('/projects')
  await expect(page.locator('a.work', { hasText: project.title })).toHaveCount(0)

  await page.goto('/admin/projects')
  await expect(page.locator('tbody tr', { hasText: project.title })).toBeVisible()
  await menuAction(page, `Ubah status ${project.title}`, 'Terbit')
  await expect(page.locator('tbody tr', { hasText: project.title })).toContainText('Terbit')
  expect(statusChanges).toEqual(['published'])

  await page.goto('/projects')
  await expect(page.locator('a.work', { hasText: project.title })).toBeVisible()
})

test('editor: menyimpan proyek terbit tidak mengubah statusnya, mengarsipkan lewat menu', async ({
  page,
}) => {
  const saves = []
  await seedSession(page, VALID_TOKEN)
  await mockApi(page)
  await mockMembers(page)
  await mockProjects(page)
  await page.route('**/api/admin/projects/1', (route) => {
    if (route.request().method() !== 'PUT') return route.fallback()
    saves.push(route.request().postDataJSON())
    return route.fulfill({ json: { data: PROJECTS[0] } })
  })

  await page.goto('/admin/projects/1')
  await expect(page.getByRole('button', { name: 'Terbitkan' })).toHaveCount(0)
  const save = page.getByRole('button', { name: 'Simpan perubahan' })
  await expect(save).toBeDisabled()
  await expect(save).toHaveAccessibleDescription('Belum ada perubahan untuk disimpan.')
  await page.getByLabel(/Judul/).first().fill('Judul baru')
  await save.click()
  await expect(page).toHaveURL(/\/admin\/projects$/)
  expect(saves[0]).not.toHaveProperty('status')

  await page.goto('/admin/projects/1')
  await menuAction(page, 'Aksi lain', 'Arsipkan')
  await expect(page.getByText('Proyek diarsipkan dan tidak tampil di situs.')).toBeVisible()
  expect(saves[1].status).toBe('archived')
})
