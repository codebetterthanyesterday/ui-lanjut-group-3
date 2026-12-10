// Susunan seksi halaman (E9-14). Konten menyimpan layout { order, hidden }
// (kontrak backend PageContentRules::layout). Isinya seksi tetap tersimpan walau disembunyikan.

/**
 * Rapikan layout tersimpan terhadap daftar seksi yang dikenal:
 * - seksi asing dan duplikat dibuang,
 * - seksi baru yang belum ada di urutan tersimpan ditambahkan di akhir sesuai urutan bawaan.
 */
export function normalizeLayout(ids, layout) {
  const known = new Set(ids)
  const order = []
  for (const id of [...(layout?.order ?? []), ...ids]) {
    if (known.has(id) && !order.includes(id)) order.push(id)
  }
  const hidden = [...new Set(layout?.hidden ?? [])].filter((id) => known.has(id))
  return { order, hidden }
}

/** Seksi yang tampil, berurutan. Dipakai halaman publik untuk merender seksi. */
export function visibleSections(ids, layout) {
  const { order, hidden } = normalizeLayout(ids, layout)
  return order.filter((id) => !hidden.includes(id))
}
