import { expect, test } from '@playwright/test'
import { VALID_TOKEN, mockApi, seedSession } from './support/mock-api'
import { mockMembers, MEMBERS } from './support/mock-members'
import { mockPages } from './support/mock-pages'
import { mockProjects, PROJECTS } from './support/mock-projects'

/**
 * Status nonaktif dan loading di alur utama: klik ganda, API lambat, API gagal, alasan yang bisa
 * dibaca, keyboard, dan kontras di kedua tema.
 */

/** Tahan jawaban sampai `finish(status, body)` dipanggil; permintaan yang masuk dihitung. */
function slow() {
  const waiting = []
  return {
    hold: (route) => waiting.push(route),
    count: () => waiting.length,
    finish: (status, json) =>
      waiting.at(-1).fulfill({ status, json, headers: { 'Access-Control-Allow-Origin': '*' } }),
  }
}
const width = (locator) => locator.evaluate((el) => el.getBoundingClientRect().width)

async function openContact(page) {
  await mockApi(page)
  await mockPages(page)
  await mockMembers(page)
  await mockProjects(page)
  const send = slow()
  await page.route('**/api/messages', (route) =>
    route.request().method() === 'POST' ? send.hold(route) : route.fallback(),
  )
  await page.goto('/contact')
  return send
}

async function openAdmin(page) {
  await seedSession(page, VALID_TOKEN)
  await mockApi(page)
  await mockPages(page)
  await mockMembers(page)
  await mockProjects(page)
}

test('form kontak: klik ganda sekali kirim, terkunci saat lambat, isi tetap saat gagal', async ({
  page,
}) => {
  const send = await openContact(page)
  const button = page.locator('form button[type=submit]')

  // Belum lengkap: tombol tetap aktif dan fokus pindah ke isian pertama yang kurang.
  await button.click()
  await expect(page.getByText('Nama wajib diisi')).toBeVisible()
  await expect(page.getByLabel('Nama lengkap')).toBeFocused()

  await page.getByLabel('Nama lengkap').fill('Laras Wijaya')
  await page.getByLabel('Email').fill('laras@kopinusa.id')
  await page.getByLabel('Nomor HP').fill('081234567890')
  await page.getByRole('radio', { name: 'Website' }).click()
  await page.getByLabel('Ceritanya begini').fill('Kami butuh website katalog untuk kedai kopi.')
  await button.dblclick()

  await expect(button).toHaveAttribute('aria-busy', 'true')
  await expect(page.getByLabel('Nama lengkap')).toBeDisabled()
  await button.click({ force: true })
  expect(send.count()).toBe(1)

  await send.finish(500, { message: 'x' })
  await expect(button).not.toHaveAttribute('aria-busy', 'true')
  await expect(page.getByLabel('Nama lengkap')).toBeEnabled()
  await expect(page.getByLabel('Nama lengkap')).toHaveValue('Laras Wijaya')
})

test('editor proyek: simpan nonaktif beralasan, klik ganda sekali kirim, lebar tombol tetap', async ({
  page,
}) => {
  await openAdmin(page)
  const save = slow()
  await page.route('**/api/admin/projects/1', (route) =>
    route.request().method() === 'PUT' ? save.hold(route) : route.fallback(),
  )
  await page.goto('/admin/projects/1')
  const button = page.getByRole('button', { name: 'Simpan perubahan' })
  await expect(button).toHaveAccessibleDescription('Belum ada perubahan untuk disimpan.')

  // Hanya keyboard: tombolnya bisa difokus, alasannya tampil, dan Enter tidak menyimpan.
  await button.focus()
  await expect(page.locator('.reason-bubble')).toBeVisible()
  await expect(page.locator('.reason-bubble')).toHaveText('Belum ada perubahan untuk disimpan.')
  await page.keyboard.press('Enter')
  expect(save.count()).toBe(0)

  const title = page.getByLabel(/Judul/).first()
  await title.fill('Judul baru')
  await expect(button).toBeEnabled()
  const before = await width(button)
  await button.dblclick()
  await expect(button).toHaveAttribute('aria-busy', 'true')
  expect(Math.abs((await width(button)) - before)).toBeLessThan(1)
  await expect(title).toBeDisabled()
  expect(save.count()).toBe(1)

  await save.finish(500, { message: 'x' })
  await expect(title).toBeEnabled()
  await expect(title).toHaveValue('Judul baru')

  await button.click()
  await expect.poll(save.count).toBe(2)
  await save.finish(200, { data: PROJECTS[0] })
  await expect(page).toHaveURL(/\/admin\/projects$/)
})

test('unggah media: tombol terkunci selama lambat, gagal bisa dicoba lagi', async ({ page }) => {
  await openAdmin(page)
  const upload = slow()
  await page.route('**/api/admin/media**', (route) =>
    route.request().method() === 'POST'
      ? upload.hold(route)
      : route.fulfill({ json: { data: [], meta: { total: 0, last_page: 1 } } }),
  )
  await page.goto('/admin/media')
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from('test') })
  await page.getByRole('button', { name: 'Unggah 1 berkas' }).dblclick()

  const reason = 'Tunggu unggahan selesai atau batalkan dulu.'
  await expect(
    page.getByRole('button', { name: 'Pilih berkas', exact: true }),
  ).toHaveAccessibleDescription(reason)
  await expect(page.getByRole('button', { name: 'Keluarkan foto.png' })).toBeDisabled()
  await expect.poll(upload.count).toBe(1)

  await upload.finish(500, { message: 'x' })
  await expect(page.locator('.queue-row.failed')).toHaveCount(1)
  await page.getByRole('button', { name: 'Unggah 1 berkas' }).click()
  await expect.poll(upload.count).toBe(2)
  await upload.finish(201, {
    data: { id: 1, url: '/m.png', original_name: 'foto.png', mime_type: 'image/png', size: 4 },
  })
  await expect(page.locator('.queue-row.done')).toHaveCount(1)
})

for (const colorScheme of ['light', 'dark']) {
  test(`kontras teks tombol nonaktif terbaca di tema ${colorScheme}`, async ({ page }) => {
    await openAdmin(page)
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await page.goto('/admin/projects/1')
    const button = page.getByRole('button', { name: 'Simpan perubahan' })
    await expect(button).toBeDisabled()
    const ratio = () =>
      button.evaluate((el) => {
        const canvas = document.createElement('canvas').getContext('2d', {
          willReadFrequently: true,
        })
        const paint = (...colors) => {
          for (const color of colors) {
            canvas.fillStyle = color
            canvas.fillRect(0, 0, 1, 1)
          }
          return [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3)
        }
        const light = (rgb) => {
          const [r, g, b] = rgb.map((v) =>
            v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
          )
          return 0.2126 * r + 0.7152 * g + 0.0722 * b
        }
        const page = getComputedStyle(document.body).backgroundColor
        const { backgroundColor, color } = getComputedStyle(el)
        const [a, b] = [
          light(paint(page, backgroundColor)),
          light(paint(page, backgroundColor, color)),
        ].sort((x, y) => y - x)
        return (a + 0.05) / (b + 0.05)
      })
    await expect.poll(ratio).toBeGreaterThanOrEqual(4.5)
  })
}

test('form kontak: anggota yang penuh tidak bisa dipilih', async ({ page }) => {
  await openContact(page)
  const busy = MEMBERS.find((member) => !member.available)
  test.skip(!busy, 'Semua anggota tiruan tersedia')
  await expect(page.locator('#c-to option', { hasText: busy.name })).toBeDisabled()
})

test('CMS: urutan pertama dan simpan tanpa perubahan menjelaskan alasannya', async ({ page }) => {
  await openAdmin(page)
  await page.goto('/admin/pages/home')
  await expect(page.getByRole('button', { name: 'Simpan draf' })).toHaveAccessibleDescription(
    'Belum ada perubahan untuk disimpan.',
  )
  // Lewat keyboard: panah bawah membuka menu dan langsung memfokuskan aksi pertama.
  await page
    .getByRole('button', { name: /^Urutan/ })
    .first()
    .press('ArrowDown')
  const up = page.locator('.action-menu:popover-open').getByRole('button', { name: /Naikkan/ })
  await expect(up).toHaveAccessibleDescription('Sudah di urutan pertama.')
  await expect(up).toBeFocused()
  await page.keyboard.press('Enter')
  // Menu tetap terbuka dan alasannya tampil di atasnya.
  await expect(page.locator('.action-menu:popover-open')).toBeVisible()
  await expect(page.locator('.reason-bubble')).toHaveText('Sudah di urutan pertama.')
  const gap = async () => {
    const bubble = await page.locator('.reason-bubble').boundingBox()
    const item = await up.boundingBox()
    return (
      Math.abs(bubble.y + bubble.height - item.y) + Math.max(0, item.x - bubble.x - bubble.width)
    )
  }
  await expect.poll(gap).toBeLessThan(20)
})
