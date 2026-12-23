// Hitungan bidang crop untuk ImageEditor. Semua satuan piksel gambar (setelah diputar).

const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max))

/** Bidang terbesar di tengah gambar. `ratio` null = seluruh gambar. */
export function largestCrop(width, height, ratio = null) {
  let w = width
  let h = height
  if (ratio) {
    if (width / height > ratio) w = height * ratio
    else h = width / ratio
  }
  return { x: (width - w) / 2, y: (height - h) / 2, w, h }
}

/** Geser tanpa keluar dari gambar. */
export function moveCrop(crop, dx, dy, width, height) {
  return {
    ...crop,
    x: clamp(crop.x + dx, 0, width - crop.w),
    y: clamp(crop.y + dy, 0, height - crop.h),
  }
}

/** Tarik satu sudut (nw, ne, sw, se); sudut seberangnya diam dan rasio dijaga bila ada. */
export function resizeCrop(crop, corner, dx, dy, width, height, { ratio = null, min = 32 } = {}) {
  const west = corner.includes('w')
  const north = corner.includes('n')
  const anchorX = west ? crop.x + crop.w : crop.x
  const anchorY = north ? crop.y + crop.h : crop.y
  const maxW = west ? anchorX : width - anchorX
  const maxH = north ? anchorY : height - anchorY

  let w = clamp(crop.w + (west ? -dx : dx), min, maxW)
  let h = clamp(crop.h + (north ? -dy : dy), min, maxH)
  if (ratio) {
    // Ikuti arah tarikan yang lebih jauh, lalu pastikan tetap muat.
    if (Math.abs(dy) * ratio > Math.abs(dx)) w = h * ratio
    w = Math.min(w, maxW, maxH * ratio)
    h = w / ratio
  }
  return { x: west ? anchorX - w : anchorX, y: north ? anchorY - h : anchorY, w, h }
}

/** Zoom 1 = bidang terbesar dengan bentuk yang sama; 2 = setengahnya, dengan titik tengah tetap. */
export function zoomCrop(crop, zoom, width, height) {
  const full = largestCrop(width, height, crop.w / crop.h)
  const w = full.w / zoom
  const h = full.h / zoom
  return {
    x: clamp(crop.x + (crop.w - w) / 2, 0, width - w),
    y: clamp(crop.y + (crop.h - h) / 2, 0, height - h),
    w,
    h,
  }
}

export function zoomOf(crop, width, height) {
  return largestCrop(width, height, crop.w / crop.h).w / crop.w
}
