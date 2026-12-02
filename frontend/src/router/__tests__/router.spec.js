import { describe, it, expect } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import App from '@/App.vue'
import { routes } from '../routes'

function makeRouter() {
  return createRouter({ history: createMemoryHistory(), routes })
}

async function renderAt(path) {
  const router = makeRouter()
  router.push(path)
  await router.isReady()
  const wrapper = mount(App, { global: { plugins: [router] } })
  await flushPromises()
  return { wrapper, router }
}

describe('router', () => {
  it.each([
    ['/', 'home'],
    ['/about', 'about'],
    ['/team', 'team'],
    ['/team/fathin', 'member-detail'],
    ['/projects', 'projects'],
    ['/projects/web-portofolio', 'project-detail'],
    ['/contact', 'contact'],
    ['/admin/login', 'admin-login'],
    ['/admin', 'admin-dashboard'],
    ['/admin/projects/new', 'admin-project-new'],
    ['/admin/projects/12', 'admin-project-edit'],
    ['/admin/members/3', 'admin-member-edit'],
    ['/admin/messages', 'admin-messages'],
  ])('rute %s dikenali sebagai %s', (path, name) => {
    expect(makeRouter().resolve(path).name).toBe(name)
  })

  it('URL tak dikenal diarahkan ke halaman 404', async () => {
    const { wrapper, router } = await renderAt('/halaman/yang-tidak-ada')
    expect(router.currentRoute.value.name).toBe('not-found')
    expect(wrapper.text()).toContain('Halaman tidak ditemukan')
  })

  it('child route admin dirender di dalam AdminLayout', async () => {
    const { wrapper } = await renderAt('/admin/projects')
    expect(wrapper.find('.admin-layout').exists()).toBe(true)
    expect(wrapper.find('h1').text()).toBe('Proyek')
  })

  it('parameter slug diteruskan sebagai props', async () => {
    const { wrapper } = await renderAt('/team/fathin')
    expect(wrapper.find('.public-layout').exists()).toBe(true)
    expect(wrapper.text()).toContain('fathin')
  })

  it('/admin memakai meta requiresAuth untuk guard login nanti', () => {
    const route = makeRouter().resolve('/admin/media')
    expect(route.meta.requiresAuth).toBe(true)
  })
})
