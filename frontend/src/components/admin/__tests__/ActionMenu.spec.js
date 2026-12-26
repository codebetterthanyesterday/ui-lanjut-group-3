import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import ActionMenu from '../ActionMenu.vue'

let wrapper
afterEach(() => wrapper.unmount())

function render() {
  wrapper = mount(ActionMenu, {
    props: { label: 'Aksi Gatra' },
    slots: { default: '<button>Ubah</button><button disabled>Naik</button><button>Hapus</button>' },
    attachTo: document.body,
  })
  const menu = wrapper.find('.action-menu')
  menu.element.hidePopover = vi.fn()
  return { trigger: wrapper.find('button'), menu }
}

async function toggle(menu, newState) {
  const event = new Event('toggle')
  event.newState = newState
  menu.element.dispatchEvent(event)
  await wrapper.vm.$nextTick()
}

describe('ActionMenu', () => {
  it('pemicu punya nama aksesibel, terhubung ke menu, dan mengumumkan keadaannya', async () => {
    const { trigger, menu } = render()
    expect(trigger.attributes('aria-label')).toBe('Aksi Gatra')
    expect(trigger.attributes('popovertarget')).toBe(menu.attributes('id'))
    expect(trigger.attributes('aria-expanded')).toBe('false')

    await toggle(menu, 'open')
    expect(trigger.attributes('aria-expanded')).toBe('true')
    await toggle(menu, 'closed')
    expect(trigger.attributes('aria-expanded')).toBe('false')
  })

  it('menutup setelah aksi dipilih atau halaman digulir', async () => {
    const { menu } = render()
    await toggle(menu, 'open')
    await menu.find('button').trigger('click')
    expect(menu.element.hidePopover).toHaveBeenCalledTimes(1)
    window.dispatchEvent(new Event('scroll'))
    expect(menu.element.hidePopover).toHaveBeenCalledTimes(2)
  })

  it('panah masuk dari pemicu, berpindah antaraksi, dan melewati yang nonaktif', async () => {
    const { trigger, menu } = render()
    // jsdom belum menerapkan popover: tanpa atribut ini isinya dianggap terlihat.
    menu.element.removeAttribute('popover')
    const [edit, , remove] = menu.findAll('button').map((item) => item.element)
    await trigger.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(edit)
    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(remove)
    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(edit)
  })

  it('item nonaktif yang punya alasan tetap bisa dicapai panah', async () => {
    wrapper = mount(ActionMenu, {
      props: { label: 'Aksi' },
      slots: { default: '<button aria-disabled="true">Naik</button><button>Hapus</button>' },
      attachTo: document.body,
    })
    const menu = wrapper.find('.action-menu')
    menu.element.removeAttribute('popover')
    await wrapper.find('button').trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement.textContent).toBe('Naik')
  })

  it('busy: pemicu menampilkan spinner dan menu tidak terbuka', async () => {
    const { trigger, menu } = render()
    menu.element.showPopover = vi.fn()
    await wrapper.setProps({ busy: true })
    expect(trigger.attributes('aria-busy')).toBe('true')
    expect(trigger.find('.menu-spin').exists()).toBe(true)
    await trigger.trigger('keydown', { key: 'ArrowDown' })
    expect(menu.element.showPopover).not.toHaveBeenCalled()
  })
})
