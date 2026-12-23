import { expect, test } from '@playwright/test'
import { seedSession, VALID_TOKEN } from './support/mock-api.js'
import { menuAction, openSection } from './support/panel.js'

/** Alur ketua di panel anggota: tulis draf, ajukan, tarik kembali, lalu hapus. */
test('ketua membuat draf, melihat pratinjau, mengajukan, dan menariknya kembali', async ({
  page,
}) => {
  const lead = { id: 5, slug: 'dina', name: 'Dina', role: 'QA', tone: 'sage', status: 'accepted' }
  let project = null
  await seedSession(page, VALID_TOKEN)
  await page.route('**/api/**', (route) => {
    const request = route.request()
    const method = request.method()
    const path = new URL(request.url()).pathname.replace(/^\/api/, '')
    const reply = (data, status = 200) => route.fulfill({ status, json: { data } })
    if (path === '/auth/me') return reply({ id: 9, name: 'Dina', role: 'member', member_id: 5 })
    if (path === '/member/colleagues') return reply([{ id: 6, name: 'Eko', role: 'API' }])
    if (path === '/member/categories') return reply([{ id: 1, name: 'Web App' }])
    if (path === '/member/projects') return route.fulfill({ json: { projects: [], proposals: [] } })
    if (path === '/member/team-projects/7/submission') {
      const pending = { kind: 'publish', status: 'pending', note: null }
      project = { ...project, review: method === 'POST' ? pending : null }
      return reply(project)
    }
    if (path.startsWith('/member/team-projects/7/members')) {
      const eko = { id: 6, name: 'Eko', role: 'API', tone: 'blue', status: 'invited' }
      const members = project.members.slice(0, 1)
      project = { ...project, members: method === 'POST' ? [...members, eko] : members }
      return reply(project)
    }
    if (path.startsWith('/member/team-projects')) {
      if (method === 'DELETE') {
        project = null
        return route.fulfill({ status: 204 })
      }
      if (method === 'POST') {
        const { contribution, ...content } = request.postDataJSON()
        project = {
          ...content,
          id: 7,
          slug: 'pantau-kebun',
          status: 'draft',
          published: false,
          category: 'Web App',
          cover: null,
          version: 1,
          draft_version: 0,
          is_lead: true,
          my_status: 'accepted',
          lead,
          review: null,
          members: [{ ...lead, contribution }],
        }
        return reply(project, 201)
      }
      return reply(path.endsWith('/7') ? project : [project].filter(Boolean))
    }
    if (path.startsWith('/pages/')) return reply({ content: {} })
    return reply([])
  })

  await page.goto('/member/projects')
  await page.getByRole('link', { name: 'Proyek baru' }).first().click()
  await page.getByLabel('Judul proyek').fill('Pantau Kebun')
  await page.getByLabel('Ringkasan singkat').fill('Catatan panen')
  await page.getByLabel('Kategori').selectOption('1')
  await page.getByRole('button', { name: 'Ajukan', exact: true }).click()
  await expect(page.getByText('Lengkapi dulu: Cerita proyek, Kontribusi saya')).toBeVisible()
  await openSection(page, 'Cerita')
  await page.getByLabel('Cerita proyek').fill('Warga mencatat hasil panen.')
  await openSection(page, 'Tim')
  await page.getByLabel('Kontribusi saya').fill('QA')

  // Pratinjau menyimpan draf dulu supaya yang terlihat adalah isi terbaru.
  await page.getByRole('button', { name: 'Pratinjau' }).click()
  await expect(page).toHaveURL('/member/projects/7')
  const preview = page.frameLocator('iframe[title="Pratinjau proyek"]')
  await expect(preview.getByRole('heading', { name: 'Pantau Kebun' })).toBeVisible()

  await page.getByRole('button', { name: 'Ajukan', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Ajukan' }).click()
  await expect(page.getByText('Sedang ditinjau admin.')).toBeVisible()
  await expect(page.getByLabel('Judul proyek')).toHaveCount(0)
  await page.getByRole('button', { name: 'Tarik pengajuan' }).click()
  await expect(page.getByLabel('Judul proyek')).toHaveValue('Pantau Kebun')

  // Undang rekan, lalu batalkan sebelum dijawab.
  await openSection(page, 'Tim')
  await page.getByLabel('Undang anggota').selectOption('6')
  await page.getByLabel('Perannya di proyek').fill('API')
  await page.getByRole('button', { name: 'Undang', exact: true }).click()
  await expect(page.getByText('Menunggu jawaban')).toBeVisible()
  await menuAction(page, 'Aksi untuk Eko', 'Batalkan undangan')
  await expect(page.getByText('Menunggu jawaban')).toHaveCount(0)

  await menuAction(page, 'Aksi lain', 'Hapus draf')
  await page.getByRole('dialog').getByRole('button', { name: 'Hapus' }).click()
  await expect(page).toHaveURL('/member/projects')
  await expect(page.getByText('Belum ada proyek')).toBeVisible()
})
