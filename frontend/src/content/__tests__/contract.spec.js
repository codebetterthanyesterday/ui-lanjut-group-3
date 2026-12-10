// Kontrak frontend <-> backend (E9-17): nilai bawaan tiap halaman disalin ke
// backend/tests/Fixtures/page-defaults.json, lalu PageContentContractTest (PHPUnit)
// memastikan Laravel menerima bawaan itu. Jadi skema src/content/*.js dan
// PageContentRules.php tidak bisa bergeser diam-diam.
//
// Bila bawaan sengaja diubah, perbarui salinannya:
//   UPDATE_CONTRACT=1 npx vitest run src/content/__tests__/contract.spec.js
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'
import { describe, expect, it } from 'vitest'
import { PAGE_KEYS, getDefaults } from '@/content'

const FIXTURE = resolve(process.cwd(), '../backend/tests/Fixtures/page-defaults.json')

const current = () =>
  JSON.parse(JSON.stringify(Object.fromEntries(PAGE_KEYS.map((key) => [key, getDefaults(key)]))))

describe('kontrak konten dengan backend', () => {
  it('salinan bawaan untuk PHPUnit sama dengan src/content', () => {
    const data = current()
    if (process.env.UPDATE_CONTRACT) {
      writeFileSync(FIXTURE, JSON.stringify(data, null, 2) + '\n')
    }
    expect(existsSync(FIXTURE), `Buat dulu: UPDATE_CONTRACT=1 npx vitest run ${FIXTURE}`).toBe(true)
    expect(JSON.parse(readFileSync(FIXTURE, 'utf8'))).toEqual(data)
  })
})
