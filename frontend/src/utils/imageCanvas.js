// Olah gambar di browser dengan canvas: editor gambar dan pengecilan sebelum unggah.
import { MAX_BYTES } from './mediaFiles'

/** Sisi terpanjang hasil olahan. Cukup tajam untuk layar retina selebar halaman. */
export const MAX_SIDE = 2560

/**
 * Batas sisi kanvas kerja. iOS menolak kanvas di atas 16.777.216 piksel (4096 x 4096) dan
 * menghasilkan gambar kosong, padahal foto iPhone bisa 24 atau 48 megapiksel.
 */
export const MAX_CANVAS_SIDE = 4096

/** Orientasi kamera (EXIF) langsung diterapkan. */
export function decodeImage(blob) {
  return createImageBitmap(blob, { imageOrientation: 'from-image' })
}

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  return canvas
}

/** Gambar setelah diputar (kelipatan 90 derajat) dan dibalik, sisi terpanjang <= maxSide. */
export function orient(
  source,
  { rotation = 0, flipX = false, flipY = false } = {},
  maxSide = Infinity,
) {
  const scale = Math.min(1, maxSide / Math.max(source.width, source.height))
  const w = source.width * scale
  const h = source.height * scale
  const sideways = rotation % 180 !== 0
  const canvas = makeCanvas(sideways ? h : w, sideways ? w : h)
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.translate(canvas.width / 2, canvas.height / 2)
  // Balik diterapkan pada yang terlihat di layar, jadi setelah putaran.
  ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1)
  ctx.rotate((rotation * Math.PI) / 180)
  ctx.drawImage(source, -w / 2, -h / 2, w, h)
  return canvas
}

/** Tabel nilai 0-255 yang sama dengan filter CSS brightness() lalu contrast(). */
export function toneTable(brightness, contrast) {
  return Uint8ClampedArray.from({ length: 256 }, (_, value) =>
    Math.round(((Math.min(1, (value / 255) * brightness) - 0.5) * contrast + 0.5) * 255),
  )
}

/** Hasil akhir editor. ctx.filter tidak dipakai karena belum didukung semua Safari. */
export function renderEdit(source, { crop, brightness = 1, contrast = 1, ...orientation }) {
  const oriented = orient(source, orientation, MAX_CANVAS_SIDE)
  // crop memakai ukuran asli; ratio menyesuaikannya bila kanvas kerja diperkecil.
  const ratio = Math.min(1, MAX_CANVAS_SIDE / Math.max(source.width, source.height))
  const scale = Math.min(1, MAX_SIDE / Math.max(crop.w, crop.h))
  const canvas = makeCanvas(crop.w * scale, crop.h * scale)
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(
    oriented,
    crop.x * ratio,
    crop.y * ratio,
    crop.w * ratio,
    crop.h * ratio,
    0,
    0,
    canvas.width,
    canvas.height,
  )

  if (brightness !== 1 || contrast !== 1) {
    const table = toneTable(brightness, contrast)
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
    for (let i = 0; i < pixels.data.length; i++) {
      if (i % 4 !== 3) pixels.data[i] = table[pixels.data[i]]
    }
    ctx.putImageData(pixels, 0, 0)
  }
  return canvas
}

const toBlob = (canvas, type, quality) =>
  new Promise((resolve) => canvas.toBlob(resolve, type, quality))

const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

/**
 * Ubah canvas menjadi File yang muat di batas unggah. Kualitas diturunkan dulu, baru ukurannya.
 * PNG dan WebP yang terlalu besar dicoba sebagai WebP supaya transparansinya tetap ada.
 */
export async function canvasToFile(canvas, name, type = 'image/jpeg') {
  const base = name.replace(/\.[^.]+$/, '') || 'gambar'
  const asFile = (blob) =>
    new File([blob], `${base}.${EXTENSIONS[blob.type] ?? 'png'}`, { type: blob.type })

  let current = canvas
  for (let attempt = 0; attempt < 8; attempt++) {
    const types = type === 'image/jpeg' ? ['image/jpeg'] : [type, 'image/webp']
    for (const format of types) {
      for (const quality of format === 'image/png' ? [undefined] : [0.92, 0.82, 0.72]) {
        const blob = await toBlob(current, format, quality)
        if (blob && blob.size <= MAX_BYTES) return asFile(blob)
        // Safari tidak bisa menulis WebP dan mengembalikan PNG: kualitas tidak berpengaruh.
        if (blob && blob.type !== format) break
      }
    }
    const smaller = makeCanvas(current.width * 0.75, current.height * 0.75)
    const ctx = smaller.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(current, 0, 0, smaller.width, smaller.height)
    current = smaller
  }
  throw new Error('Gambar terlalu besar dan tidak bisa diperkecil.')
}

/** Perkecil foto besar (mis. dari kamera HP) sebelum diunggah. Berkas yang sudah muat tidak diubah. */
export async function fitForUpload(file) {
  if (file.type === 'application/pdf' || file.size <= MAX_BYTES) return file
  let bitmap
  try {
    bitmap = await decodeImage(file)
  } catch {
    throw new Error('Gambar tidak bisa dibaca atau diperkecil. Coba berkas lain.')
  }
  try {
    return await canvasToFile(orient(bitmap, {}, MAX_SIDE), file.name, file.type)
  } finally {
    bitmap.close?.()
  }
}
