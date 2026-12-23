// Aturan berkas media yang sama untuk semua isian di panel Admin dan Anggota,
// mengikuti StoreMediaRequest di backend.

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const PDF_TYPE = 'application/pdf'
export const MAX_BYTES = 2 * 1024 * 1024

/** Pesan masalah berkas, atau '' bila boleh diunggah. */
export function fileProblem(file, { pdf = false } = {}) {
  // Sebagian sistem tidak mengisi file.type; pakai ekstensi.
  const pattern = pdf ? /\.(jpe?g|png|webp|pdf)$/i : /\.(jpe?g|png|webp)$/i
  const types = pdf ? [...IMAGE_TYPES, PDF_TYPE] : IMAGE_TYPES
  if (!(types.includes(file.type) || (!file.type && pattern.test(file.name)))) {
    return pdf
      ? 'format tidak didukung. Pakai JPG, PNG, WebP, atau PDF.'
      : 'Format gambar harus JPG, PNG, atau WebP.'
  }
  if (!file.size || file.size > MAX_BYTES) return 'Ukuran harus lebih dari 0 dan maksimal 2 MB.'
  return ''
}

/** Pesan paling jelas dari ApiError unggahan. */
export function uploadMessage(err) {
  return err?.fieldErrors?.file || err?.payload?.message || err?.message || 'Unggahan gagal.'
}

/** URL pratinjau lokal, atau '' bila browser tidak bisa membuatnya. */
export function previewUrl(file) {
  try {
    return URL.createObjectURL(file)
  } catch {
    return ''
  }
}
