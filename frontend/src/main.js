import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import { onUnauthorized } from './composables/useApi'

// Token tidak berlaku lagi: kembali ke halaman login admin sambil mengingat tujuan.
onUnauthorized(() => {
  const current = router.currentRoute.value
  if (current.path.startsWith('/admin') && current.path !== '/admin/login') {
    router.push({ path: '/admin/login', query: { redirect: current.fullPath } })
  }
})

const app = createApp(App)

app.use(router)

app.mount('#app')
