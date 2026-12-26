import { describe, it, expect, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import AppModal from '../AppModal.vue'

let wrapper

function mountModal(props = {}, slots = {}) {
  wrapper = mount(AppModal, { props: { open: true, title: 'Hapus proyek?', ...props }, slots })
  return wrapper
}

const sheet = () => document.body.querySelector('.sheet')

afterEach(() => {
  wrapper?.unmount()
  document.body.innerHTML = ''
})

describe('AppModal', () => {
  it('di-teleport ke body sebagai dialog berjudul', () => {
    mountModal()
    expect(sheet().getAttribute('role')).toBe('dialog')
    expect(sheet().getAttribute('aria-label')).toBe('Hapus proyek?')
    expect(sheet().querySelector('h3').textContent).toBe('Hapus proyek?')
  })

  it('tidak dirender saat open = false', () => {
    mountModal({ open: false })
    expect(sheet()).toBeNull()
  })

  it('slot default dan slot footer menggantikan tombol bawaan', () => {
    mountModal(
      {},
      {
        default: '<p class="sb2">Tindakan ini permanen.</p>',
        footer: '<button class="yes">Hapus</button>',
      },
    )
    expect(sheet().querySelector('.sb2').textContent).toBe('Tindakan ini permanen.')
    expect(sheet().querySelector('.sf .yes')).not.toBeNull()
    expect(sheet().querySelector('.sf').textContent).not.toContain('Mengerti')
  })

  it('tanpa slot footer menampilkan tombol "Mengerti" yang menutup modal', async () => {
    mountModal()
    sheet().querySelector('.sf button').click()
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('emit close lewat tombol X, klik latar, dan tombol Esc', async () => {
    mountModal()
    sheet().querySelector('[aria-label="Tutup"]').click()
    document.body.querySelector('.scrim').click()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))

    expect(wrapper.emitted('close')).toHaveLength(3)
  })

  it('modal bertumpuk: Esc hanya menutup yang teratas, scroll tetap terkunci', async () => {
    mountModal()
    const top = mount(AppModal, { props: { open: true, title: 'Editor' } })
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(top.emitted('close')).toHaveLength(1)
    expect(wrapper.emitted('close')).toBeUndefined()

    top.unmount()
    expect(document.documentElement.style.overflow).toBe('hidden')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('mengunci scroll halaman selama terbuka', async () => {
    mountModal()
    expect(document.documentElement.style.overflow).toBe('hidden')

    await wrapper.setProps({ open: false })
    await nextTick()
    expect(document.documentElement.style.overflow).toBe('')
  })

  it('busy mengunci X, klik latar, dan Esc sampai proses selesai', async () => {
    mountModal({ busy: true })
    const x = sheet().querySelector('[aria-label="Tutup"]')
    const closeAll = () => {
      x.click()
      document.body.querySelector('.scrim').click()
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    }
    closeAll()
    expect(x.getAttribute('aria-disabled')).toBe('true')
    expect(wrapper.emitted('close')).toBeUndefined()

    await wrapper.setProps({ busy: false })
    closeAll()
    expect(wrapper.emitted('close')).toHaveLength(3)
  })
})
