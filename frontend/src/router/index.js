import { createRouter, createWebHistory } from 'vue-router'
import { routes } from './routes'
import { authGuard } from './guards'

const SITE_NAME = 'Portofolio Kelompok 3'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    if (to.hash) return { el: to.hash, behavior: 'smooth' }
    return { top: 0 }
  },
})

router.beforeEach(authGuard)

router.afterEach((to) => {
  const title = to.meta.title
  document.title = title ? `${title} · ${SITE_NAME}` : SITE_NAME
})

export default router
