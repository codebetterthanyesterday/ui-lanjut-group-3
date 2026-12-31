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

  describe('fokus keyboard', () => {
    const guards = () => document.body.querySelectorAll('.scrim > [tabindex="0"]')

    function addTrigger(html = '<button>Buka</button>') {
      const holder = document.createElement('div')
      holder.innerHTML = html
      document.body.append(holder)
      const button = holder.querySelector('button')
      button.focus()
      return button
    }

    it('fokus masuk ke dialog lalu kembali ke tombol pembuka setelah ditutup', async () => {
      const trigger = addTrigger()
      mountModal()
      await nextTick()
      expect(document.activeElement).toBe(sheet())

      await wrapper.setProps({ open: false })
      await nextTick()
      expect(document.activeElement).toBe(trigger)
    })

    it('Tab dan Shift+Tab berputar di dalam dialog, elemen nonaktif dilewati', async () => {
      mountModal(
        {},
        { footer: '<button class="yes">Hapus</button><button disabled>Nonaktif</button>' },
      )
      await nextTick()
      const [before, after] = guards()

      after.focus()
      expect(document.activeElement.getAttribute('aria-label')).toBe('Tutup')
      before.focus()
      expect(document.activeElement.className).toBe('yes')
    })

    it('dibuka dari menu aksi: fokus kembali ke tombol menunya', async () => {
      const item = addTrigger(
        '<div popover="auto" id="menu-1" style="display: block"><button>Hapus</button></div><a href="#" popovertarget="menu-1">Aksi</a>',
      )
      expect(document.activeElement).toBe(item)
      mountModal()
      await nextTick()

      await wrapper.setProps({ open: false })
      await nextTick()
      expect(document.activeElement.textContent).toBe('Aksi')
    })

    it('dialog yang menggantikan dialog lain mengembalikan fokus ke pembuka pertama', async () => {
      const trigger = addTrigger()
      mountModal({}, { footer: '<button class="next">Lanjut</button>' })
      await nextTick()
      sheet().querySelector('.next').focus()

      const second = mount(AppModal, { props: { open: false, title: 'Yakin?' } })
      await Promise.all([second.setProps({ open: true }), wrapper.setProps({ open: false })])
      await nextTick()
      expect(document.activeElement.getAttribute('aria-label')).toBe('Yakin?')

      await second.setProps({ open: false })
      await nextTick()
      expect(document.activeElement).toBe(trigger)
      second.unmount()
    })

    it('fokus yang sudah dipindahkan ke isian lain tidak direbut kembali', async () => {
      addTrigger()
      const field = document.createElement('input')
      document.body.append(field)
      mountModal()
      await nextTick()

      const closing = wrapper.setProps({ open: false })
      field.focus()
      await closing
      await nextTick()
      expect(document.activeElement).toBe(field)
    })
  })
})
