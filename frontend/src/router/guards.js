import { useAuth } from '@/composables/useAuth'

/** Arahkan hanya ke jalur yang diizinkan peran; tolak URL eksternal dan halaman login. */
export function roleRedirect(value, user) {
  const role = user?.role === 'member' ? 'member' : 'admin'
  const home = role === 'member' ? '/member' : '/admin'
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return home
  try {
    const parsed = new URL(value, 'http://localhost')
    if (parsed.origin !== 'http://localhost' || /[\\\r\n]/.test(value)) return home
    const path = parsed.pathname
    if (role === 'member' && /^\/member(?:\/|$)/.test(path) && path !== '/member/preview/frame')
      return value
    if (role === 'admin' && /^\/admin(?:\/|$)/.test(path) && path !== '/admin/login') return value
  } catch {
    return home
  }
  return home
}

export function safeRedirect(value) {
  return roleRedirect(value, { role: 'admin' })
}

export async function authGuard(to) {
  const { isAuthenticated, user, fetchMe, clearSession } = useAuth()
  if (to.name === 'admin-login') return { name: 'login', query: to.query, replace: true }
  if (to.name === 'login') {
    if (isAuthenticated.value && !user.value) await fetchMe()
    return isAuthenticated.value && user.value ? roleRedirect(to.query.redirect, user.value) : true
  }

  if (!to.matched.some((record) => record.meta.requiresAuth)) return true
  if (!isAuthenticated.value) {
    clearSession()
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  if (!user.value && !(await fetchMe())) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  const portal = to.matched.some((record) => record.meta.portal)
  if (portal && !user.value?.member_id) return '/admin'
  if (!portal && user.value?.role === 'member') return '/member'
  return true
}
