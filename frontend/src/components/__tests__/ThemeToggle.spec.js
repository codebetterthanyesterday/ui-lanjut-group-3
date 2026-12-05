import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'

enableAutoUnmount(afterEach)

beforeEach(() => {
  vi.resetModules()
  localStorage.removeItem('portofolio.theme')
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
  }))
})

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.removeItem('portofolio.theme')
  document.documentElement.removeAttribute('data-theme')
})

describe('ThemeToggle', () => {
  it('mengganti tema dan label aksesibel melalui klik', async () => {
    const { default: ThemeToggle } = await import('../ThemeToggle.vue')
    const button = mount(ThemeToggle).get('button')

    expect(button.attributes('aria-label')).toBe('Tema: Sistem. Klik untuk ganti')

    await button.trigger('click')
    expect(button.attributes('aria-label')).toBe('Tema: Terang. Klik untuk ganti')
    expect(document.documentElement.dataset.theme).toBe('light')

    await button.trigger('click')
    expect(button.attributes('aria-label')).toBe('Tema: Gelap. Klik untuk ganti')
    expect(document.documentElement.dataset.theme).toBe('dark')

    await button.trigger('click')
    expect(button.attributes('aria-label')).toBe('Tema: Sistem. Klik untuk ganti')
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
  })

  it('menampilkan label versi lebar sesuai tema tersimpan', async () => {
    localStorage.setItem('portofolio.theme', 'dark')
    const { default: ThemeToggle } = await import('../ThemeToggle.vue')
    const button = mount(ThemeToggle, { props: { label: true } }).get('button')

    expect(button.text()).toBe('Tema: Gelap')
    expect(button.attributes('title')).toBe('Tema: Gelap')
  })
})
