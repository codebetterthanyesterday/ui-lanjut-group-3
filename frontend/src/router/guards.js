import { useAuth } from '@/composables/useAuth'

/** Hanya izinkan redirect ke halaman admin internal (mencegah open redirect). */
export function safeRedirect(value) {
  return typeof value === 'string' && value.startsWith('/admin') && !value.startsWith('//')
    ? value
    : '/admin'
}

/**
 * Guard global:
 * - rute dengan meta.requiresAuth tanpa sesi -> /admin/login?redirect=<tujuan>
 * - sudah masuk tetapi membuka /admin/login -> langsung ke dashboard
 */
export async function authGuard(to) {
  const { isAuthenticated, user, fetchMe, clearSession } = useAuth()
  const needsAuth = to.matched.some((record) => record.meta.requiresAuth)

  const portal = to.matched.some((record) => record.meta.portal)
  const login = portal ? 'login' : 'admin-login'
  if (to.name === 'admin-login' || to.name === 'login') {
    if (isAuthenticated.value && !user.value) await fetchMe()
    if (user.value?.role === 'member') return '/member'
    return isAuthenticated.value ? safeRedirect(to.query.redirect) : true
  }

  if (!needsAuth) return true

  if (!isAuthenticated.value) {
    clearSession()
    return { name: login, query: { redirect: to.fullPath } }
  }

  // Muat data admin sekali setelah halaman dimuat ulang; token kedaluwarsa akan ditolak server.
  if (!user.value && !(await fetchMe())) {
    return { name: login, query: { redirect: to.fullPath } }
  }

  if (portal && !user.value?.member_id) return '/admin'
  if (!portal && user.value?.role === 'member') return '/member'
  return true
}
