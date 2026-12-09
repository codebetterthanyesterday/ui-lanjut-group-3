import { expect, test } from '@playwright/test'
import { mockApi, seedSession, VALID_TOKEN } from './support/mock-api'

test('admin menyimpan pengaturan dan perubahan tampil di halaman publik', async ({
  page,
  isMobile,
}) => {
  const seo = { title: 'Portofolio tim' }
  let settings = { seo, hero: { lede: 'Pengantar awal.' } }

  await mockApi(page)
  await seedSession(page, VALID_TOKEN)
  await page.route('**/api/members', (route) => route.fulfill({ json: { data: [] } }))
  await page.route('**/api/projects*', (route) =>
    route.fulfill({ json: { data: [], meta: { total: 0 } } }),
  )
  await page.route('**/api/site-settings', (route) => route.fulfill({ json: { data: settings } }))
  // Halaman publik membaca konten terbit per halaman (E9). Backend menyusunnya dari pengaturan
  // yang sama: hero -> home, about -> about.intro, contact/social/seo -> global.
  const pages = () => ({
    home: { hero: settings.hero },
    about: { intro: settings.about },
    global: { contact: settings.contact, social: settings.social, seo: settings.seo },
  })
  await page.route('**/api/pages/*', (route) => {
    const key = new URL(route.request().url()).pathname.split('/').pop()
    route.fulfill({ json: { data: { key, content: pages()[key] ?? {}, published_at: null } } })
  })
  await page.route('**/api/admin/site-settings', async (route) => {
    const request = route.request()
    expect(request.method()).toBe('PUT')
    expect(request.headers().authorization).toBe('Bearer ' + VALID_TOKEN)
    const payload = request.postDataJSON()

    if (payload.contact.email === 'email-salah') {
      return route.fulfill({
        status: 422,
        json: {
          message: 'Periksa isian.',
          errors: { 'contact.email': ['Email tidak valid.'] },
        },
      })
    }

    expect(payload.seo).toEqual(seo)
    settings = payload
    await route.fulfill({ json: { data: settings } })
  })

  await page.goto('/admin')
  const menu = isMobile
    ? page.getByRole('banner')
    : page.getByRole('navigation', { name: 'Tautan lain' })
  await menu.getByRole('link', { name: 'Pengaturan situs' }).click()
  await expect(page).toHaveURL('/admin/settings')
  await expect(page.getByLabel('Pengantar hero')).toHaveValue('Pengantar awal.')

  await page.getByLabel('Pengantar hero').fill('Pengantar dari pengaturan.')
  await page.getByLabel('Manifesto tim').fill('Manifesto dari pengaturan.')
  await page.getByLabel('GitHub', { exact: true }).fill('https://github.com/example')
  await page.getByLabel('Email tim').fill('email-salah')
  await page.getByRole('button', { name: 'Simpan pengaturan' }).click()
  await expect(page.getByText('Email tidak valid.')).toBeVisible()
  await expect(page.getByLabel('Email tim')).toHaveAttribute('aria-invalid', 'true')

  await page.getByLabel('Email tim').fill('halo@example.test')
  await page.getByRole('button', { name: 'Simpan pengaturan' }).click()
  await expect(page.getByText('Pengaturan situs berhasil disimpan.')).toBeVisible()

  await page.goto('/')
  await expect(page.getByText('Pengantar dari pengaturan.')).toBeVisible()
  const footer = page.locator('footer')
  await expect(footer.getByText('halo@example.test')).toBeVisible()
  await expect(footer.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
    'href',
    'https://github.com/example',
  )

  await page.goto('/about')
  await expect(page.getByText('Manifesto dari pengaturan.')).toBeVisible()
})
