// API tiruan untuk functional test. Bentuk respons mengikuti backend Laravel (be/auth-sanctum).

export const ADMIN = {
  id: 1,
  name: 'Admin Portofolio',
  email: 'admin@portofolio.test',
  password: 'password',
}

export const VALID_TOKEN = '1|token-e2e'

function json(route, status, body) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    headers: { 'Access-Control-Allow-Origin': '*' },
    body: body === undefined ? '' : JSON.stringify(body),
  })
}

/**
 * Pasang API tiruan pada halaman.
 * Mengembalikan objek `calls` untuk memeriksa endpoint apa saja yang dipanggil.
 */
export async function mockApi(page) {
  const calls = []

  await page.route('**/api/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname.replace(/^\/api/, '')
    const method = request.method()

    if (method === 'OPTIONS') {
      return route.fulfill({
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE',
          'Access-Control-Allow-Headers': 'authorization,content-type,accept',
        },
      })
    }

    calls.push(`${method} ${path}`)
    const authorized = request.headers()['authorization'] === `Bearer ${VALID_TOKEN}`

    if (method === 'POST' && path === '/auth/login') {
      const body = request.postDataJSON() ?? {}
      const errors = {}
      if (!body.email) errors.email = ['Email wajib diisi.']
      if (!body.password) errors.password = ['Kata sandi wajib diisi.']
      if (Object.keys(errors).length) return json(route, 422, { message: 'Invalid', errors })

      if (body.email !== ADMIN.email || body.password !== ADMIN.password) {
        return json(route, 401, { message: 'Email atau kata sandi salah.' })
      }
      return json(route, 200, {
        token: VALID_TOKEN,
        expires_at: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
        user: { id: ADMIN.id, name: ADMIN.name, email: ADMIN.email, role: 'admin' },
      })
    }

    if (!authorized) return json(route, 401, { message: 'Unauthenticated.' })

    if (method === 'GET' && ['/admin/me', '/auth/me'].includes(path)) {
      return json(route, 200, { data: { id: ADMIN.id, name: ADMIN.name, email: ADMIN.email } })
    }
    if (method === 'POST' && path === '/admin/logout') return route.fulfill({ status: 204 })

    return json(route, 404, { message: 'Not Found' })
  })

  return calls
}

/** Simulasikan sesi lama yang tersimpan di browser (token + masa berlaku). */
export async function seedSession(page, token, expiresAt) {
  await page.addInitScript(
    ([t, e]) => {
      localStorage.setItem('portofolio.token', t)
      if (e) localStorage.setItem('portofolio.token_expires_at', e)
    },
    [token, expiresAt],
  )
}
