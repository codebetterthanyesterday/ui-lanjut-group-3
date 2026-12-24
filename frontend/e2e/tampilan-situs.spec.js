import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { mockApi, seedSession, VALID_TOKEN } from './support/mock-api'
import { mockPages } from './support/mock-pages'
import { menuAction, openSection } from './support/panel.js'

const record = (key, extra = {}) => ({
  key,
  draft: null,
  published: {},
  has_draft: false,
  published_at: null,
  updated_at: null,
  updated_by: null,
  ...extra,
})

test('admin membuka Tampilan situs, mengubah Beranda, dan menyimpan draf', async ({
  page,
  isMobile,
}) => {
  let home = record('home')
  const sent = []

  await mockApi(page)
  await seedSession(page, VALID_TOKEN)
  await page.route('**/api/members', (route) => route.fulfill({ json: { data: [] } }))
  await page.route('**/api/admin/pages', (route) => route.fulfill({ json: { data: [home] } }))
  await page.route('**/api/admin/pages/home', async (route) => {
    const request = route.request()
    expect(request.headers().authorization).toBe('Bearer ' + VALID_TOKEN)
    if (request.method() === 'PUT') {
      const { content } = request.postDataJSON()
      sent.push(content)
      if (content.hero?.title_lead === '') {
        return route.fulfill({
          status: 422,
          json: {
            message: 'Periksa isian.',
            errors: { 'hero.title_lead': ['Judul awal wajib diisi.'] },
          },
        })
      }
      if (content.hero?.title_lead?.length > 24) {
        return route.fulfill({
          status: 422,
          json: {
            message: 'Periksa isian.',
            errors: { 'hero.title_lead': ['Judul awal maksimal 24 karakter.'] },
          },
        })
      }
      home = record('home', { draft: content, has_draft: true, updated_by: 'Admin' })
    }
    await route.fulfill({ json: { data: home } })
  })

  await page.goto('/admin')
  if (isMobile) await page.getByRole('button', { name: 'Lainnya' }).click()
  const menu = page.getByRole('navigation', {
    name: isMobile ? 'Tautan lain' : 'Navigasi admin',
  })
  await menu.getByRole('link', { name: 'Tampilan situs' }).click()
  await expect(page).toHaveURL('/admin/pages')
  await page.getByRole('link', { name: /Beranda/ }).click()
  await expect(page).toHaveURL('/admin/pages/home')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Beranda')

  await page.getByLabel('Judul awal').fill('')
  await page.getByRole('button', { name: 'Simpan draf' }).click()
  await expect(page.getByText('Judul awal wajib diisi.')).toBeVisible()

  // Galat 422 tampil di bawah isiannya.
  await page.getByLabel('Judul awal').fill('Judul yang jauh terlalu panjang')
  await page.getByRole('button', { name: 'Simpan draf' }).click()
  await expect(page.getByText('Judul awal maksimal 24 karakter.')).toBeVisible()

  // Kembalikan ke bawaan, lalu ubah kalimat pembuka lewat pencarian isian.
  await page.getByRole('button', { name: 'Kembalikan ke bawaan' }).first().click()
  await page.getByRole('combobox', { name: 'Cari isian' }).fill('kalimat pembuka')
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Kalimat pembuka')).toBeFocused()
  await page.getByLabel('Kalimat pembuka').fill('Kami membangun web yang rapi.')
  await page.getByRole('button', { name: 'Simpan draf' }).click()

  await expect(page.getByText('Draf disimpan.')).toBeVisible()
  await expect(page.getByText('Ada draf belum terbit')).toBeVisible()
  expect(sent.at(-1)).toEqual({ hero: { lede: 'Kami membangun web yang rapi.' } })
})

test('terbitkan, buang draf, dan peringatan saat meninggalkan editor', async ({ page }) => {
  await mockApi(page)
  await seedSession(page, VALID_TOKEN)
  await page.route('**/api/members', (route) => route.fulfill({ json: { data: [] } }))
  await page.route('**/api/projects*', (route) =>
    route.fulfill({ json: { data: [], meta: { total: 0 } } }),
  )
  await mockPages(page)

  await page.goto('/admin/pages/home')
  const lede = page.getByLabel('Kalimat pembuka')
  await expect(page.getByRole('button', { name: 'Terbitkan' })).toBeDisabled()

  // Ubah lalu langsung Terbitkan: perubahan ikut disimpan dulu.
  await lede.fill('Versi terbit pertama.')
  await page.getByRole('button', { name: 'Terbitkan' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('termasuk perubahan yang belum disimpan')
  await dialog.getByRole('button', { name: 'Terbitkan' }).click()
  await expect(page.getByText('Beranda diterbitkan.')).toBeVisible()
  await expect(page.locator('.editor-bar').getByText('Terbit', { exact: true })).toBeVisible()

  // Simpan draf lalu buang: isian kembali ke versi terbit.
  await lede.fill('Draf yang akan dibuang.')
  await page.getByRole('button', { name: 'Simpan draf' }).click()
  await expect(page.locator('.editor-bar').getByText('Ada draf belum terbit')).toBeVisible()
  await menuAction(page, 'Aksi lain', 'Buang draf')
  await dialog.getByRole('button', { name: 'Buang draf' }).click()
  await expect(lede).toHaveValue('Versi terbit pertama.')
  await expect(page.locator('.editor-bar').getByText('Terbit', { exact: true })).toBeVisible()

  // Perubahan belum disimpan: pindah halaman memunculkan dialog.
  await lede.fill('Belum disimpan.')
  await page.getByRole('link', { name: 'Kembali ke daftar halaman' }).click()
  await expect(dialog).toContainText('Tinggalkan tanpa menyimpan?')
  await dialog.getByRole('button', { name: 'Tetap di sini' }).click()
  await expect(page).toHaveURL('/admin/pages/home')
  await expect(lede).toHaveValue('Belum disimpan.')

  await page.getByRole('link', { name: 'Kembali ke daftar halaman' }).click()
  await dialog.getByRole('button', { name: 'Buang perubahan' }).click()
  await expect(page).toHaveURL('/admin/pages')

  // Pengunjung melihat versi terbit, bukan draf.
  await page.goto('/')
  await expect(page.getByText('Versi terbit pertama.')).toBeVisible()
})

test('pratinjau langsung berubah saat mengetik tanpa menyimpan', async ({ page, isMobile }) => {
  await mockApi(page)
  await seedSession(page, VALID_TOKEN)
  await page.route('**/api/members', (route) => route.fulfill({ json: { data: [] } }))
  await page.route('**/api/projects*', (route) =>
    route.fulfill({ json: { data: [], meta: { total: 0 } } }),
  )
  const store = await mockPages(page)

  await page.goto('/admin/pages/home')
  const preview = page.frameLocator('iframe[title^="Pratinjau"]')
  const lead = page.getByLabel('Judul awal')

  if (isMobile) {
    // Layar sempit: ubah dulu, lalu buka pratinjau sebagai lembar penuh.
    await lead.fill('Halo')
    await page.getByRole('button', { name: 'Pratinjau', exact: true }).click()
    await expect(preview.locator('h1')).toContainText('Halo')
  } else {
    // Layar lebar: panel pratinjau sudah terbuka di kanan dan berubah saat mengetik.
    await expect(preview.locator('h1')).toContainText('Kami')
    await lead.fill('Halo')
    await expect(preview.locator('h1')).toContainText('Halo')
  }

  await page.getByRole('button', { name: 'Pratinjau tema gelap' }).click()
  await expect(preview.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark')

  // Tidak ada yang tersimpan: pratinjau hanya lewat postMessage.
  expect(store.home?.draft ?? null).toBeNull()
})

test('pengunjung biasa tidak bisa memicu mode pratinjau', async ({ page }) => {
  await page.route('**/api/**', (route) => route.fulfill({ json: { data: [] } }))
  await page.goto('/?preview')
  await expect(page.locator('h1')).toContainText('Kami')
  await page.evaluate(() =>
    window.postMessage(
      { type: 'cms:preview', key: 'home', content: { hero: { title_lead: 'Diretas' } } },
      window.location.origin,
    ),
  )
  await page.waitForTimeout(300)
  await expect(page.locator('h1')).not.toContainText('Diretas')
})

test('SEO halaman: pratinjau hasil pencarian lalu judul tab berubah setelah terbit', async ({
  page,
}) => {
  await mockApi(page)
  await seedSession(page, VALID_TOKEN)
  await page.route('**/api/members', (route) => route.fulfill({ json: { data: [] } }))
  await mockPages(page)

  await page.goto('/admin/pages/team')
  await openSection(page, 'SEO')
  const result = page.getByLabel('Pratinjau hasil pencarian')
  await expect(result).toContainText("Tim · 3's Studio")

  await page.getByLabel('Judul tab').fill('Kenalan dengan tim kami')
  await page.getByLabel('Deskripsi meta').fill('Enam mahasiswa, satu studio.')
  await expect(result).toContainText('Kenalan dengan tim kami')
  await expect(page.getByText(/Deskripsi 28 karakter, masih pendek/)).toBeVisible()

  await page.getByRole('button', { name: 'Terbitkan' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Terbitkan' }).click()
  await expect(page.getByText('Tim diterbitkan.')).toBeVisible()

  await page.goto('/team')
  await expect(page).toHaveTitle('Kenalan dengan tim kami')
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    'Enam mahasiswa, satu studio.',
  )
})

test('susunan seksi Beranda: sembunyikan & urutkan, publik berubah setelah terbit', async ({
  page,
}) => {
  await mockApi(page)
  await seedSession(page, VALID_TOKEN)
  await page.route('**/api/members', (route) => route.fulfill({ json: { data: [] } }))
  await page.route('**/api/projects*', (route) =>
    route.fulfill({ json: { data: [], meta: { total: 0 } } }),
  )
  await mockPages(page)

  await page.goto('/admin/pages/home')
  await page.getByRole('switch', { name: 'Tampilkan Pita anggota' }).click()
  for (let i = 0; i < 4; i++) await menuAction(page, 'Urutan Ajakan kontak', /Naikkan/)
  // Hero tetap paling atas; Ajakan kontak menjadi seksi pertama yang bisa diatur.
  await expect(page.locator('.collapse-title').nth(1)).toHaveText('Ajakan kontak')
  await expect(page.locator('[data-section="members"]')).toContainText('Disembunyikan')

  await page.getByRole('button', { name: 'Terbitkan' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Terbitkan' }).click()
  await expect(page.getByText('Beranda diterbitkan.')).toBeVisible()

  await page.goto('/')
  await expect(page.locator('.cta-wrap')).toBeVisible()
  await expect(page.locator('.bands-wrap')).toHaveCount(0)
  const ctaTop = await page.locator('.cta-wrap').evaluate((el) => el.offsetTop)
  const marqueeTop = await page
    .locator('.wrap.sec')
    .first()
    .evaluate((el) => el.offsetTop)
  expect(ctaTop).toBeLessThan(marqueeTop)
})

test('riwayat revisi: pulihkan versi lama ke draf lalu Urungkan', async ({ page }) => {
  await mockApi(page)
  await seedSession(page, VALID_TOKEN)
  await page.route('**/api/members', (route) => route.fulfill({ json: { data: [] } }))
  await page.route('**/api/projects*', (route) =>
    route.fulfill({ json: { data: [], meta: { total: 0 } } }),
  )
  await mockPages(page)

  await page.goto('/admin/pages/home')
  const lede = page.getByLabel('Kalimat pembuka')
  const dialog = page.getByRole('dialog')
  const publish = async (text) => {
    await lede.fill(text)
    await page.getByRole('button', { name: 'Terbitkan' }).click()
    await dialog.getByRole('button', { name: 'Terbitkan' }).click()
    await expect(page.getByText('Beranda diterbitkan.').last()).toBeVisible()
    await expect(dialog).toHaveCount(0)
  }
  await publish('Versi pertama.')
  await publish('Versi kedua.')

  await menuAction(page, 'Aksi lain', 'Riwayat')
  const panel = page.getByRole('dialog', { name: 'Riwayat revisi' })
  await expect(panel.locator('li')).toHaveCount(2)
  await expect(panel.locator('li').first()).toContainText('Sedang terbit')
  await panel.getByRole('button', { name: 'Pulihkan revisi 1 ke draf' }).click()

  await expect(panel).toHaveCount(0)
  await expect(lede).toHaveValue('Versi pertama.')
  await expect(page.locator('.editor-bar').getByText('Ada draf belum terbit')).toBeVisible()
  await page.getByRole('button', { name: 'Urungkan' }).click()
  await expect(page.getByText('Pemulihan diurungkan.')).toBeVisible()
  await expect(lede).toHaveValue('Versi kedua.')
  await expect(page.locator('.editor-bar').getByText('Terbit', { exact: true })).toBeVisible()

  // Pengunjung tetap melihat versi terbit terakhir.
  await page.goto('/')
  await expect(page.getByText('Versi kedua.')).toBeVisible()
})

test('bandingkan revisi: hanya isian yang berubah, pulihkan satu isian ke form', async ({
  page,
}) => {
  await mockApi(page)
  await seedSession(page, VALID_TOKEN)
  await page.route('**/api/members', (route) => route.fulfill({ json: { data: [] } }))
  await page.route('**/api/projects*', (route) =>
    route.fulfill({ json: { data: [], meta: { total: 0 } } }),
  )
  await mockPages(page)

  await page.goto('/admin/pages/home')
  const lede = page.getByLabel('Kalimat pembuka')
  const dialog = page.getByRole('dialog')
  const publish = async (text) => {
    await lede.fill(text)
    await page.getByRole('button', { name: 'Terbitkan' }).click()
    await dialog.getByRole('button', { name: 'Terbitkan' }).click()
    await expect(page.getByText('Beranda diterbitkan.').last()).toBeVisible()
    await expect(dialog).toHaveCount(0)
  }
  await publish('Versi pertama.')
  await publish('Versi kedua.')

  await menuAction(page, 'Aksi lain', 'Riwayat')
  const panel = page.getByRole('dialog', { name: 'Riwayat revisi' })
  await panel.getByRole('button', { name: 'Bandingkan revisi 1 dengan draf sekarang' }).click()
  await expect(panel.getByRole('heading', { name: 'Revisi 1 vs draf sekarang' })).toBeVisible()

  // Hanya isian yang berubah yang tampil.
  const rows = panel.locator('.diffs li')
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('Kalimat pembuka')
  await expect(rows.first().locator('.before')).toContainText('Versi pertama.')
  await expect(rows.first().locator('.after')).toContainText('Versi kedua.')

  await panel.getByRole('button', { name: 'Pulihkan isian ini: Kalimat pembuka' }).click()
  await expect(panel.getByText('Tidak ada perbedaan')).toBeVisible()
  await expect(page.getByText('Isian “Kalimat pembuka” dipulihkan dari revisi.')).toBeVisible()

  await panel.getByRole('button', { name: 'Kembali ke riwayat' }).click()
  await panel.getByRole('button', { name: 'Tutup riwayat' }).click()
  await expect(lede).toHaveValue('Versi pertama.')
  // Belum disimpan: hanya form yang berubah, status halaman tetap Terbit.
  await expect(page.locator('.editor-bar').getByText('Belum disimpan')).toBeVisible()
  await expect(page.locator('.editor-bar').getByText('Terbit', { exact: true })).toBeVisible()
})

test('jadwal terbit: draf terbit sendiri saat waktunya tiba, dan jadwal bisa dibatalkan', async ({
  page,
}) => {
  let now = Date.parse('2026-12-10T02:00:00Z')
  await page.clock.install({ time: now })
  await mockApi(page)
  await seedSession(page, VALID_TOKEN)
  await page.route('**/api/members', (route) => route.fulfill({ json: { data: [] } }))
  await page.route('**/api/projects*', (route) =>
    route.fulfill({ json: { data: [], meta: { total: 0 } } }),
  )
  await mockPages(page, { now: () => now })

  await page.goto('/admin/pages/home')
  const lede = page.getByLabel('Kalimat pembuka')
  const status = page.locator('.editor-bar')
  const note = page.getByRole('status').filter({ hasText: 'Terbit otomatis' })
  const modal = page.getByRole('dialog', { name: 'Jadwalkan Beranda' })

  // Jadwalkan lalu batalkan.
  await lede.fill('Terbit sesuai jadwal.')
  await menuAction(page, 'Aksi lain', 'Jadwalkan')
  await expect(modal.getByLabel('Tanggal dan jam terbit')).toHaveValue(/T\d\d:\d\d$/)
  await expect(modal.getByText(/^Terbit .*Desember 2026/)).toBeVisible()
  await modal.getByRole('button', { name: 'Jadwalkan' }).click()
  await expect(page.getByText(/Beranda dijadwalkan terbit/)).toBeVisible()
  await expect(status.getByText('Terjadwal')).toBeVisible()
  await expect(note).toBeVisible()

  await note.getByRole('button', { name: 'Batalkan jadwal' }).click()
  await expect(page.getByText('Jadwal terbit dibatalkan. Draf tetap tersimpan.')).toBeVisible()
  await expect(status.getByText('Ada draf belum terbit')).toBeVisible()
  await expect(note).toHaveCount(0)

  // Jadwalkan lagi (usulan awal: satu jam lagi), lalu majukan waktu melewati jadwal.
  await menuAction(page, 'Aksi lain', 'Jadwalkan')
  await modal.getByRole('button', { name: 'Jadwalkan' }).click()
  await expect(status.getByText('Terjadwal')).toBeVisible()
  await expect(page).toHaveURL(/admin\/pages\/home/)

  now += 2 * 60 * 60 * 1000
  await page.clock.fastForward('02:00:00')
  await expect(page.getByText('Beranda sudah terbit sesuai jadwal.')).toBeVisible()
  await expect(status.getByText('Terbit', { exact: true })).toBeVisible()
  await expect(note).toHaveCount(0)

  await page.goto('/admin/pages')
  const card = page.locator('.card', { hasText: 'Beranda' })
  await expect(card).toContainText('Terbit')
  await expect(card).not.toContainText('Terjadwal')
  await page.goto('/')
  await expect(page.getByText('Terbit sesuai jadwal.')).toBeVisible()
})

test('isian gambar: unggah lewat ImageUploader, tampil di pratinjau dan halaman publik', async ({
  page,
  isMobile,
}) => {
  const PNG = fileURLToPath(new URL('../../postman/fixtures/contoh-media.png', import.meta.url))
  const URL_GAMBAR = 'http://localhost:8000/storage/media/2026/12/tim.png'
  await mockApi(page)
  await seedSession(page, VALID_TOKEN)
  await page.route('**/api/members', (route) => route.fulfill({ json: { data: [] } }))
  await page.route('**/api/projects*', (route) =>
    route.fulfill({ json: { data: [], meta: { total: 0 } } }),
  )
  let uploaded = null
  await page.route('**/api/admin/media', (route) => {
    uploaded = route.request().postData()
    route.fulfill({
      status: 201,
      json: { data: { id: 7, url: URL_GAMBAR, alt_text: 'Foto bersama tim' } },
    })
  })
  await page.route(URL_GAMBAR, (route) => route.fulfill({ path: PNG }))
  const store = await mockPages(page)

  await page.goto('/admin/pages/about')
  await openSection(page, 'Foto tim')
  const field = page.locator('[data-path="team_photo.image"]')
  await field.getByLabel('Teks alternatif (alt text)').fill('Foto bersama tim')
  await field.locator('input[type="file"]').setInputFiles(PNG)
  await expect(field.locator('.uploader img')).toHaveAttribute('src', URL_GAMBAR)
  await expect(field.getByLabel('Atau tempel URL gambar')).toHaveValue(URL_GAMBAR)
  expect(uploaded).toContain('Foto bersama tim')

  // Pratinjau langsung memakai gambar yang baru diunggah.
  if (isMobile) await page.getByRole('button', { name: 'Pratinjau' }).click()
  const preview = page.frameLocator('.preview-pane iframe')
  await expect(preview.locator(`img[src="${URL_GAMBAR}"]`)).toBeVisible()
  if (isMobile) await page.getByRole('button', { name: 'Tutup pratinjau' }).click()

  await page.getByRole('button', { name: 'Terbitkan' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Terbitkan' }).click()
  await expect(page.getByText('Tentang diterbitkan.').last()).toBeVisible()
  // Kontrak konten tetap { url, alt }: id media tidak ikut tersimpan.
  expect(store.about.published.team_photo.image).toEqual({
    url: URL_GAMBAR,
    alt: 'Foto bersama tim',
  })

  await page.goto('/about')
  const img = page.getByRole('img', { name: 'Foto bersama tim' })
  await img.scrollIntoViewIfNeeded()
  await expect(img).toHaveAttribute('src', URL_GAMBAR)
  await expect.poll(() => img.evaluate((el) => el.complete && el.naturalWidth > 0)).toBe(true)
})

test('klik-untuk-ubah: klik teks di pratinjau memfokuskan isiannya', async ({ page, isMobile }) => {
  await mockApi(page)
  await seedSession(page, VALID_TOKEN)
  await page.route('**/api/members', (route) => route.fulfill({ json: { data: [] } }))
  await page.route('**/api/projects*', (route) =>
    route.fulfill({ json: { data: [], meta: { total: 0 } } }),
  )
  await mockPages(page)

  await page.goto('/admin/pages/home')
  const openPreview = async () => {
    if (isMobile) await page.getByRole('button', { name: 'Pratinjau' }).click()
  }
  const frame = page.frameLocator('iframe')

  // Teks halaman ini: isiannya digulir & difokuskan (di HP lembar pratinjau ditutup dulu).
  await page.getByLabel('Kalimat pembuka').fill('Kalimat yang bisa diklik.')
  await openPreview()
  await frame.getByText('Kalimat yang bisa diklik.').click()
  await expect(page.getByLabel('Kalimat pembuka')).toBeFocused()

  await openPreview()
  await frame.locator('[data-cms-field="home:contact_cta.button"]').first().click()
  await expect(page).toHaveURL('/admin/pages/home')
  await expect(page.locator('[data-path="contact_cta.button"] input')).toBeFocused()

  // Teks milik Global (footer): ditawarkan untuk membuka editor Global.
  await openPreview()
  await frame.locator('[data-cms-field^="global:footer."]').first().click()
  await expect(page.getByText('Teks ini diatur di halaman Global.')).toBeVisible()
  await page.getByRole('button', { name: 'Buka Global' }).click()
  await expect(page).toHaveURL('/admin/pages/global')
  await expect(page.locator('.cms-field.flash')).toHaveCount(1)
})

test('pratinjau layar penuh: menutupi layar, ganti ukuran, Esc kembali, klik teks ke isian', async ({
  page,
  isMobile,
}) => {
  await mockApi(page)
  await seedSession(page, VALID_TOKEN)
  await page.route('**/api/members', (route) => route.fulfill({ json: { data: [] } }))
  await page.route('**/api/projects*', (route) =>
    route.fulfill({ json: { data: [], meta: { total: 0 } } }),
  )
  await mockPages(page)

  await page.goto('/admin/pages/home')
  await page.getByLabel('Kalimat pembuka').fill('Terlihat di layar penuh.')
  if (isMobile) await page.getByRole('button', { name: 'Pratinjau' }).click()
  const frame = page.frameLocator('iframe')
  await expect(frame.getByText('Terlihat di layar penuh.')).toBeVisible()

  const enter = page.getByRole('button', { name: 'Layar penuh', exact: true })
  await enter.click()
  const overlay = page.getByRole('dialog', { name: 'Pratinjau layar penuh' })
  await expect(overlay).toBeVisible()
  const exit = overlay.getByRole('button', { name: 'Keluar layar penuh' })
  await expect(exit).toBeFocused()
  await expect(exit).toHaveAttribute('aria-pressed', 'true')

  // Menutupi seluruh viewport, dan isi pratinjau tidak dimuat ulang.
  const viewport = page.viewportSize()
  const box = await overlay.boundingBox()
  expect(box).toEqual({ x: 0, y: 0, width: viewport.width, height: viewport.height })
  // Benar-benar paling atas: bar editor (sticky) dan menu admin tidak menembus overlay.
  const topmost = await page.evaluate(
    ([w, h]) =>
      [
        [w * 0.4, 40],
        [w * 0.4, 150],
        [20, h / 2],
        [w - 20, h - 20],
      ].every(([x, y]) => document.elementFromPoint(x, y)?.closest('.preview.fullscreen')),
    [viewport.width, viewport.height],
  )
  expect(topmost).toBe(true)
  await expect(frame.getByText('Terlihat di layar penuh.')).toBeVisible()

  // Layar lebar langsung memakai Desktop; di HP dipilih lewat tombol.
  const desktop = overlay.getByRole('button', { name: 'Desktop' })
  if (isMobile) await desktop.click()
  await expect(desktop).toHaveAttribute('aria-pressed', 'true')
  // Halaman memenuhi area pratinjau: diperkecil di layar sempit, melebar di layar besar.
  const iframe = overlay.locator('iframe')
  const fills = async () => {
    const stage = await overlay.locator('.stage').boundingBox()
    const inner = await iframe.boundingBox()
    return Math.abs(stage.width - inner.width) < 5
  }
  await expect.poll(fills).toBe(true)
  if (!isMobile) {
    await page.setViewportSize({ width: 1920, height: 1080 })
    await expect.poll(fills).toBe(true)
    await page.setViewportSize(viewport)
  }

  // Esc tetap jalan walau fokus sudah pindah ke dalam iframe.
  await iframe.evaluate((el) => el.contentWindow.focus())
  await page.keyboard.press('Escape')
  await expect(overlay).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Layar penuh', exact: true })).toBeFocused()

  // Klik teks dari layar penuh: keluar dulu, lalu isiannya difokuskan.
  await page.getByRole('button', { name: 'Layar penuh', exact: true }).click()
  await frame.getByText('Terlihat di layar penuh.').click()
  await expect(overlay).toHaveCount(0)
  await expect(page.getByLabel('Kalimat pembuka')).toBeFocused()
})
