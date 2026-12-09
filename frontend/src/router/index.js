import { createRouter, createWebHistory } from 'vue-router'
import { routes } from './routes'
import { authGuard } from './guards'
import { getDefaults } from '@/content'
import { scrollBehavior } from './transition'

const SITE_NAME = getDefaults('global').identity.name

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior,
})

router.beforeEach(authGuard)

router.afterEach((to) => {
  const title = to.meta.title
  document.title = title ? `${title} · ${SITE_NAME}` : SITE_NAME
})

export default router
