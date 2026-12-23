import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { expect, it } from 'vitest'

const SRC = resolve(process.cwd(), 'src')

/**
 * Peminify build membuang `backdrop-filter` bila `-webkit-backdrop-filter` ditulis setelahnya,
 * jadi blur hilang di Chrome dan Android hanya pada versi produksi.
 */
it('-webkit-backdrop-filter selalu ditulis sebelum backdrop-filter', () => {
  const wrong = readdirSync(SRC, { recursive: true })
    .filter((file) => /\.(vue|css)$/.test(file))
    .filter((file) =>
      /(^|\s)backdrop-filter:[^;]+;\s*-webkit-backdrop-filter:/.test(
        readFileSync(join(SRC, file), 'utf8'),
      ),
    )

  expect(wrong).toEqual([])
})
