import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { mockApi, seedSession, VALID_TOKEN } from './support/mock-api'

const PHOTO = fileURLToPath(new URL('./fixtures/galeri-masuk.jpg', import.meta.url))
const URL_FOTO = 'http://localhost:8000/storage/media/2026/12/foto.jpg'
const media = {
  id: 5,
  url: URL_FOTO,
  original_name: 'foto.jpg',
  mime_type: 'image/jpeg',
  size: 1000,
  alt_text: 'Foto tim',
  usages: [],
}

/** Isi berkas dari badan multipart. */
function filePart(request) {
  const body = request.postDataBuffer()
  const start = body.indexOf('\r\n\r\n', body.indexOf('filename=')) + 4
  return body.subarray(start, body.indexOf('\r\n--', start))
}

/** Ukuran gambar menurut browser. */
const dimensions = (page, buffer) =>
  page.evaluate(async (base64) => {
    const blob = await (await fetch(`data:image/jpeg;base64,${base64}`)).blob()
    const { width, height } = await createImageBitmap(blob)
    return { width, height }
  }, buffer.toString('base64'))

test.beforeEach(async ({ page }) => {
  await mockApi(page)
  await seedSession(page, VALID_TOKEN)
  await page.route(URL_FOTO, (route) => route.fulfill({ path: PHOTO }))
  await page.route('**/api/admin/media/5', (route) => route.fulfill({ json: { data: media } }))
  await page.route('**/api/admin/media/5/file', (route) => route.fulfill({ path: PHOTO }))
})

test('crop, putar, lalu simpan sebagai salinan atau ganti gambar asli', async ({ page }) => {
  const sent = []
  await page.route('**/api/admin/media?*', (route) =>
    route.fulfill({ json: { data: [media], meta: { total: 1, last_page: 1 } } }),
  )
  const accept = async (route) => {
    sent.push({ url: route.request().url(), file: filePart(route.request()) })
    await route.fulfill({ status: 201, json: { data: { ...media, id: 6 } } })
  }
  await page.route('**/api/admin/media', accept)
  await page.route('**/api/admin/media/5/replace', accept)

  await page.goto('/admin/media')
  const openEditor = async () => {
    await page.getByRole('button', { name: 'Buka detail foto.jpg' }).click()
    await page.getByRole('button', { name: 'Edit gambar' }).click()
    return page.getByRole('dialog', { name: 'Edit gambar' })
  }
  const original = await dimensions(page, readFileSync(PHOTO))

  let editor = await openEditor()
  await expect(editor).toContainText(`Hasil ${original.width} × ${original.height} px`)
  await editor.getByRole('button', { name: '1:1' }).click()
  const side = Math.min(original.width, original.height)
  await expect(editor).toContainText(`Hasil ${side} × ${side} px`)

  // Sudut bidang crop bisa ditarik; rasio 1:1 tetap terjaga.
  const corner = editor.getByRole('button', { name: /Sudut kanan bawah/ })
  await corner.scrollIntoViewIfNeeded()
  const box = await corner.boundingBox()
  await page.mouse.move(box.x + 16, box.y + 16)
  await page.mouse.down()
  await page.mouse.move(box.x - 34, box.y - 34, { steps: 4 })
  await page.mouse.up()
  await expect(editor).not.toContainText(`Hasil ${side} × ${side} px`)
  const label = await editor.getByText(/^Hasil/).textContent()
  const [width, height] = label.match(/\d+/g).map(Number)
  expect(Math.abs(width - height)).toBeLessThanOrEqual(1)

  // Bidang crop juga bisa digeser lewat keyboard, dan dialog muat di layar.
  const area = editor.getByRole('group', { name: /Bidang crop/ })
  const before = await area.getAttribute('style')
  await area.focus()
  await page.keyboard.press('Shift+ArrowRight')
  await expect(area).not.toHaveAttribute('style', before)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

  await editor.getByRole('button', { name: 'Simpan sebagai salinan' }).click()
  await expect(editor).toHaveCount(0)
  expect(sent[0].url).toMatch(/\/admin\/media$/)
  const copy = await dimensions(page, sent[0].file)
  expect(Math.abs(copy.width - width)).toBeLessThanOrEqual(1)
  expect(Math.abs(copy.height - height)).toBeLessThanOrEqual(1)

  editor = await openEditor()
  await editor.getByRole('button', { name: 'Putar ke kanan' }).click()
  await editor.getByRole('button', { name: 'Ganti gambar asli' }).click()
  await expect(editor).toHaveCount(0)
  expect(sent[1].url).toMatch(/\/admin\/media\/5\/replace$/)
  expect(await dimensions(page, sent[1].file)).toEqual({
    width: original.height,
    height: original.width,
  })
})

test('foto besar diperkecil sebelum diunggah', async ({ page }) => {
  let bytes = 0
  await page.route('**/api/admin/media?*', (route) => route.fulfill({ json: { data: [] } }))
  await page.route('**/api/admin/media', (route) => {
    bytes = filePart(route.request()).length
    return route.fulfill({ status: 201, json: { data: media } })
  })
  await page.goto('/admin/media')
  // Derau acak tidak bisa dimampatkan, jadi berkasnya pasti lebih dari 2 MB.
  const base64 = await page.evaluate(() => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 1800, height: 1400 })
    const ctx = canvas.getContext('2d')
    const pixels = ctx.createImageData(1800, 1400)
    for (let i = 0; i < pixels.data.length; i++)
      pixels.data[i] = i % 4 === 3 ? 255 : Math.random() * 256
    ctx.putImageData(pixels, 0, 0)
    return canvas.toDataURL('image/jpeg', 1).split(',')[1]
  })
  const buffer = Buffer.from(base64, 'base64')
  expect(buffer.length).toBeGreaterThan(2 * 1024 * 1024)
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'kamera.jpg', mimeType: 'image/jpeg', buffer })
  await page.getByRole('button', { name: 'Unggah 1 berkas' }).click()
  await expect(page.locator('.queue-row.done')).toHaveCount(1)
  expect(bytes).toBeGreaterThan(0)
  expect(bytes).toBeLessThanOrEqual(2 * 1024 * 1024)
})

test('foto 24 megapiksel diolah di bawah batas kanvas iPhone', async ({ page }) => {
  await page.goto('/login')
  const result = await page.evaluate(async () => {
    const { renderEdit } = await import('/src/utils/imageCanvas.js')
    const photo = document.createElement('canvas')
    photo.width = 5712
    photo.height = 4284
    const ctx = photo.getContext('2d')
    ctx.fillStyle = '#f00'
    ctx.fillRect(0, 0, 2856, 4284)
    ctx.fillStyle = '#00f'
    ctx.fillRect(2856, 0, 2856, 4284)

    const made = []
    const create = document.createElement.bind(document)
    document.createElement = (tag) => {
      const el = create(tag)
      if (tag === 'canvas') made.push(el)
      return el
    }
    // Potongan tepat di garis tengah: kiri merah, kanan biru.
    const out = renderEdit(photo, { crop: { x: 2756, y: 100, w: 200, h: 200 } })
    const color = (x) => [...out.getContext('2d').getImageData(x, 100, 1, 1).data].join()
    return {
      largest: Math.max(...made.map((c) => c.width * c.height)),
      size: [out.width, out.height],
      left: color(60),
      right: color(140),
    }
  })
  expect(result.largest).toBeLessThanOrEqual(4096 * 4096)
  expect(result.size).toEqual([200, 200])
  expect(result.left).toBe('255,0,0,255')
  expect(result.right).toBe('0,0,255,255')
})
