import { createRouter, createWebHistory } from 'vue-router'
import { routes } from './routes'
import { authGuard } from './guards'
import { scrollBehavior } from './transition'
import { installDocumentTitle } from './title'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior,
})

router.beforeEach(authGuard)

installDocumentTitle(router)

export default router
