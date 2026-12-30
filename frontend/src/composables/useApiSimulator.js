import { ref } from 'vue'

/**
 * Simulasi keadaan API untuk demo Modul 6, tanpa mematikan server Laravel.
 * Hanya membungkus fetch selama panel presentasi terpasang, dan hanya untuk
 * pembacaan data publik anggota dan karya. Permintaan lain selalu diteruskan.
 */
export const API_MODES = [
  { key: 'normal', label: 'Normal' },
  { key: 'slow', label: 'Lambat' },
  { key: 'fail', label: 'Gagal' },
  { key: 'empty', label: 'Kosong' },
]
export const SLOW_MS = 2600

const PUBLIC_DATA = /\/api\/(members|projects)(\/[^/]+)?$/
const PUBLIC_LIST = /\/api\/(members|projects)$/

const mode = ref('normal')
let original = null

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

/** Server lambat: menunggu, tetapi selesai lebih cepat bila keadaannya diganti. */
async function slowDown() {
  for (let waited = 0; mode.value === 'slow' && waited < SLOW_MS; waited += 100) {
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
}

async function simulatedFetch(input, init = {}) {
  const path = new URL(typeof input === 'string' ? input : input.url, location.href).pathname
  const passthrough = () => original.call(window, input, init)
  if ((init.method ?? 'GET') !== 'GET' || !PUBLIC_DATA.test(path)) return passthrough()

  if (mode.value === 'slow') await slowDown()
  if (init.signal?.aborted) throw new DOMException('Permintaan dibatalkan.', 'AbortError')
  if (mode.value === 'fail') return json(500, { message: 'Server Error' })
  if (mode.value === 'empty' && PUBLIC_LIST.test(path)) {
    return json(200, { data: [], meta: { total: 0 } })
  }
  return passthrough()
}

export function useApiSimulator() {
  function install() {
    if (original) return
    original = window.fetch
    window.fetch = simulatedFetch
  }

  function uninstall() {
    mode.value = 'normal'
    if (!original) return
    window.fetch = original
    original = null
  }

  return { mode, install, uninstall }
}
