import { describe, expect, it } from 'vitest'
import { fitForUpload, toneTable } from '../imageCanvas'

describe('imageCanvas', () => {
  it('tabel nada: netral tidak mengubah, kecerahan dan kontras sesuai filter CSS', () => {
    expect([...toneTable(1, 1)]).toEqual(Array.from({ length: 256 }, (_, i) => i))
    expect(toneTable(1.5, 1)[100]).toBe(150)
    expect(toneTable(1.5, 1)[250]).toBe(255)
    expect(toneTable(1, 1.5)[0]).toBe(0)
    expect(toneTable(1, 0.5)[0]).toBe(64)
  })

  it('berkas yang sudah muat dan PDF tidak disentuh; foto besar yang rusak ditolak', async () => {
    const small = new File(['x'], 'a.png', { type: 'image/png' })
    expect(await fitForUpload(small)).toBe(small)
    const big = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'b.jpg', { type: 'image/jpeg' })
    await expect(fitForUpload(big)).rejects.toThrow('tidak bisa dibaca')
  })
})
