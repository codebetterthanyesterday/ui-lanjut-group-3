import { describe, expect, it } from 'vitest'
import { largestCrop, moveCrop, resizeCrop, zoomCrop, zoomOf } from '../cropGeometry'

const inside = (c, w, h) =>
  c.x >= -1e-9 && c.y >= -1e-9 && c.x + c.w <= w + 1e-9 && c.y + c.h <= h + 1e-9

describe('cropGeometry', () => {
  it('bidang terbesar mengikuti rasio dan berada di tengah', () => {
    expect(largestCrop(400, 200)).toEqual({ x: 0, y: 0, w: 400, h: 200 })
    expect(largestCrop(400, 200, 1)).toEqual({ x: 100, y: 0, w: 200, h: 200 })
    expect(largestCrop(200, 400, 1)).toEqual({ x: 0, y: 100, w: 200, h: 200 })
  })

  it('geseran berhenti di tepi gambar', () => {
    const crop = { x: 100, y: 0, w: 200, h: 200 }
    expect(moveCrop(crop, 999, -50, 400, 200)).toEqual({ x: 200, y: 0, w: 200, h: 200 })
  })

  it('menarik sudut: sudut seberang diam, rasio terjaga, tetap di dalam gambar', () => {
    const crop = { x: 50, y: 50, w: 100, h: 100 }
    expect(resizeCrop(crop, 'se', 30, 10, 400, 300)).toEqual({ x: 50, y: 50, w: 130, h: 110 })
    expect(resizeCrop(crop, 'nw', 20, 20, 400, 300)).toEqual({ x: 70, y: 70, w: 80, h: 80 })
    for (const corner of ['nw', 'ne', 'sw', 'se']) {
      for (const [dx, dy] of [
        [500, 500],
        [-500, -500],
        [500, -500],
        [-40, 10],
      ]) {
        const next = resizeCrop(crop, corner, dx, dy, 400, 300, { ratio: 1 })
        expect(next.w / next.h).toBeCloseTo(1)
        expect(inside(next, 400, 300)).toBe(true)
      }
    }
  })

  it('zoom mengecilkan bidang di titik tengah yang sama dan bisa dibaca kembali', () => {
    const zoomed = zoomCrop(largestCrop(400, 200, 1), 2, 400, 200)
    expect(zoomed).toEqual({ x: 150, y: 50, w: 100, h: 100 })
    expect(zoomOf(zoomed, 400, 200)).toBe(2)
    expect(inside(zoomCrop({ x: 300, y: 100, w: 100, h: 100 }, 1, 400, 200), 400, 200)).toBe(true)
  })
})
