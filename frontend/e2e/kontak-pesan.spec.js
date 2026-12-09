import { expect, test } from '@playwright/test'
import { VALID_TOKEN, mockApi, seedSession } from './support/mock-api'

const MEMBERS = [
  { id: 1, slug: 'fathin', name: 'Fathin Abrar', role: 'Fullstack', tone: 'lime', available: true },
  { id: 6, slug: 'rizki', name: 'Rizki', role: 'QA & DevOps', tone: 'sage', available: true },
]

test.describe('Alur Kontak, Tiket, Pesan Saya, Kotak Pesan & Ikhtisar', () => {
  test('pengunjung mengirim form kontak ke anggota tertentu sampai tiket sukses dan Pesan saya', async ({
    page,
  }) => {
    const savedMessages = []

    await page.route('**/api/members', (route) => route.fulfill({ json: { data: MEMBERS } }))
    await page.route('**/api/projects*', (route) =>
      route.fulfill({ json: { data: [], meta: { total: 0 } } }),
    )
    await page.route('**/api/pages/*', (route) =>
      route.fulfill({ json: { data: { key: 'global', content: {} } } }),
    )
    await page.route('**/api/messages', async (route) => {
      if (route.request().method() !== 'POST') return route.fallback()
      const body = route.request().postDataJSON()
      const created = {
        id: 1,
        reference: 'MSG-26-0001',
        to_member_id: body.to_member_id,
        to_member: MEMBERS.find((m) => m.id === body.to_member_id) ?? null,
        name: body.name,
        email: body.email,
        phone: body.phone,
        need: body.need,
        body: body.body,
        status: 'sent',
        reply: null,
        created_at: '2026-12-09T10:00:00+07:00',
      }
      savedMessages.push(created)
      await route.fulfill({ status: 201, json: { data: created } })
    })
    await page.route('**/api/messages/MSG-26-0001', (route) =>
      route.fulfill({ json: { data: savedMessages[0] } }),
    )

    await page.goto('/contact/rizki')

    await expect(page.locator('#c-to')).toHaveValue('rizki')

    // Kirim kosong dulu untuk memverifikasi validasi per kolom
    await page.getByRole('button', { name: 'Kirim' }).click()
    await expect(page.getByText('Nama wajib diisi')).toBeVisible()

    await page.getByLabel('Nama lengkap').fill('Laras Wijaya')
    await page.getByLabel('Email').fill('laras@kopinusa.id')
    await page.getByLabel('Nomor HP').fill('081234567890')
    await page.getByRole('radio', { name: 'Website' }).click()
    await page
      .getByLabel('Ceritanya begini')
      .fill('Kami ingin berdiskusi pembuatan website katalog untuk kedai kopi.')

    await page.getByRole('button', { name: 'Kirim' }).click()

    await expect(page).toHaveURL('/contact/tiket/MSG-26-0001')
    await expect(page.getByRole('heading', { name: 'Terkirim!' })).toBeVisible()
    await expect(page.getByText('MSG-26-0001')).toBeVisible()

    await page.getByRole('link', { name: 'Lihat pesan saya' }).click()
    await expect(page).toHaveURL('/messages')
    await expect(page.getByText('MSG-26-0001')).toBeVisible()
    await expect(page.getByText('TERKIRIM', { exact: true })).toBeVisible()
  })

  test('admin melihat ikhtisar dashboard, membuka pesan masuk (auto Dibaca), dan membalas', async ({
    page,
    isMobile,
  }) => {
    await seedSession(page, VALID_TOKEN)
    await mockApi(page)

    const inbox = [
      {
        id: 1,
        reference: 'MSG-26-0001',
        to_member_id: null,
        to_member: null,
        name: 'Laras Wijaya',
        email: 'laras@kopinusa.id',
        phone: '081234567890',
        need: 'Website',
        body: 'Butuh website katalog tiga cabang kedai kopi.',
        status: 'sent',
        reply: null,
        created_at: '2026-12-09T09:00:00+07:00',
      },
    ]

    await page.route('**/api/admin/dashboard', (route) =>
      route.fulfill({
        json: {
          data: {
            members: { total: 2, available: 2, busy: 0, items: MEMBERS },
            projects: {
              total: 3,
              published: 2,
              draft: 1,
              archived: 0,
              featured: 1,
              by_category: [{ name: 'Web App', slug: 'web-app', count: 3 }],
            },
            messages: {
              total: 1,
              unread: inbox[0].status === 'sent' ? 1 : 0,
              read: 0,
              replied: 0,
              recent: inbox,
            },
            attention: {
              unread_messages: 1,
              unreplied_messages: 1,
              draft_projects: 1,
              busy_members: 0,
            },
            activity: [
              {
                id: 'message-1',
                type: 'message',
                title: 'Pesan dari Laras Wijaya',
                subtitle: 'Website · MSG-26-0001',
                status: 'sent',
                at: '2026-12-09T09:00:00+07:00',
              },
            ],
          },
        },
      }),
    )

    const handleAdminMessages = async (route) => {
      const url = route.request().url()
      const method = route.request().method()

      if (url.endsWith('/status') && method === 'PATCH') {
        inbox[0] = { ...inbox[0], status: 'read' }
        return route.fulfill({ json: { data: inbox[0] } })
      }
      if (url.endsWith('/reply') && method === 'POST') {
        const body = route.request().postDataJSON()
        inbox[0] = { ...inbox[0], status: 'replied', reply: body.reply }
        return route.fulfill({ json: { data: inbox[0] } })
      }
      return route.fulfill({
        json: {
          data: inbox,
          counts: {
            all: 1,
            sent: inbox[0].status === 'sent' ? 1 : 0,
            read: inbox[0].status === 'read' ? 1 : 0,
            replied: inbox[0].status === 'replied' ? 1 : 0,
          },
        },
      })
    }

    await page.route('**/api/admin/messages', handleAdminMessages)
    await page.route('**/api/admin/messages/**', handleAdminMessages)

    await page.goto('/admin')
    await expect(page.getByText('1 pesan baru belum dibaca')).toBeVisible()
    await expect(page.getByText('Komposisi proyek')).toBeVisible()

    const nav = page.getByRole('navigation', {
      name: isMobile ? 'Navigasi admin (HP)' : 'Navigasi admin',
    })
    await nav.getByRole('link', { name: /Pesan/ }).click()
    await expect(page).toHaveURL('/admin/messages')

    await page.getByRole('option', { name: /Laras Wijaya/ }).click()

    const container = isMobile
      ? page.getByRole('dialog', { name: 'Laras Wijaya' })
      : page.getByLabel('Detail pesan')

    await expect(container.getByText('MSG-26-0001')).toBeVisible()

    const replyBox = isMobile ? page.locator('#sheet-reply-body') : page.locator('#pane-reply-body')
    await replyBox.fill('Halo Laras, kami siap berdiskusi minggu depan.')
    await container.getByRole('button', { name: 'Kirim balasan' }).click()

    await expect(container.getByText('Halo Laras, kami siap berdiskusi minggu depan.')).toBeVisible()
  })
})
