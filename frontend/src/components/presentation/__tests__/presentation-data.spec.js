// @vitest-environment node
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { routes } from '@/router/routes'
import { STEPS } from '../data/guide'
import { MATERIALS, MODULES } from '../data/modules'
import { RUBRIC } from '../data/rubric'

const repo = resolve(import.meta.dirname, '../../../../..')
const names = (list) => list.flatMap((r) => [r.name, ...names(r.children ?? [])]).filter(Boolean)

describe('isi mode presentasi', () => {
  it('setiap file di peta modul benar-benar ada', () => {
    const missing = MATERIALS.flatMap((m) => m.files).filter((f) => !existsSync(resolve(repo, f)))
    expect(missing).toEqual([])
  })

  it('semua modul 0 sampai 6 punya materi dengan id unik', () => {
    expect(MODULES.map((m) => m.n)).toEqual([0, 1, 2, 3, 4, 5, 6])
    for (const { n } of MODULES) expect(MATERIALS.some((m) => m.m === n)).toBe(true)
    expect(new Set(MATERIALS.map((m) => m.id)).size).toBe(MATERIALS.length)
  })

  it('penanda menunjuk rute yang dikenal', () => {
    const known = [...names(routes), '*public', '*admin']
    const used = MATERIALS.flatMap((m) => m.on ?? []).map((spot) => spot.route)
    expect(used.filter((name) => !known.includes(name))).toEqual([])
  })

  it('langkah panduan dan penilaian merujuk materi serta langkah yang ada', () => {
    const ids = MATERIALS.map((m) => m.id)
    expect(STEPS.flatMap((s) => s.mats).filter((id) => !ids.includes(id))).toEqual([])
    const steps = RUBRIC.flatMap((r) => r.items ?? []).map((i) => i.step ?? 0)
    expect(Math.max(...steps)).toBeLessThan(STEPS.length)
  })

  it('bobot penilaian berjumlah 100', () => {
    expect(RUBRIC.reduce((sum, r) => sum + r.weight, 0)).toBe(100)
  })
})
