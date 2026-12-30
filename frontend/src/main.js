import '@fontsource-variable/urbanist'
import './assets/tokens.css'
import './assets/base.css'
import './assets/glass.css'
import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import { onUnauthorized } from './composables/useApi'
import { useFeatures } from './composables/useFeatures'
import { startPreviewListener } from './composables/usePageContent'

// Token tidak berlaku lagi: kembali ke halaman login sambil mengingat tujuan.
onUnauthorized(() => {
  const current = router.currentRoute.value
  if (current.meta.requiresAuth) {
    router.push({
      name: 'login',
      query: { redirect: current.fullPath },
    })
  }
})

// Di dalam iframe pratinjau editor CMS: terima draf lewat postMessage.
startPreviewListener()

// Sakelar fitur dari Pengaturan (mis. mode presentasi). Aplikasi tidak menunggunya.
useFeatures().loadFeatures()

const app = createApp(App)

app.use(router)

app.mount('#app')
