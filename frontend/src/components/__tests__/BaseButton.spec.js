import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import BaseButton from '../BaseButton.vue'
import { useReason } from '@/composables/useReason'

const { reason, hide } = useReason()
const onClick = vi.fn()

function button(props, options = {}) {
  return mount(BaseButton, {
    props,
    attrs: { onClick },
    slots: { default: 'Simpan' },
    attachTo: document.body,
    ...options,
  })
}

afterEach(() => {
  hide()
  onClick.mockReset()
  document.body.innerHTML = ''
})

describe('BaseButton', () => {
  it('aktif: klik sampai ke pemakai dan tidak ada atribut nonaktif', async () => {
    const wrapper = button({ disabledReason: 'Belum ada perubahan.' })
    await wrapper.trigger('click')

    expect(onClick).toHaveBeenCalledOnce()
    expect(wrapper.attributes('aria-disabled')).toBeUndefined()
    expect(wrapper.attributes('aria-describedby')).toBeUndefined()
  })

  it('nonaktif tanpa alasan memakai atribut disabled asli', () => {
    const wrapper = button({ disabled: true })
    expect(wrapper.element.disabled).toBe(true)
    expect(wrapper.attributes('aria-disabled')).toBeUndefined()
  })

  it('nonaktif dengan alasan tetap bisa difokus, alasannya tertaut, klik diabaikan', async () => {
    const wrapper = button({ disabled: true, disabledReason: 'Belum ada perubahan.' })
    wrapper.element.focus()
    await wrapper.trigger('click')

    expect(document.activeElement).toBe(wrapper.element)
    expect(wrapper.element.disabled).toBe(false)
    expect(wrapper.attributes('aria-disabled')).toBe('true')
    const note = document.getElementById(wrapper.attributes('aria-describedby'))
    expect(note.textContent).toBe('Belum ada perubahan.')
    expect(onClick).not.toHaveBeenCalled()
  })

  it('alasan tampil saat fokus atau hover dan hilang sesudahnya', async () => {
    const wrapper = button({ disabled: true, disabledReason: 'Belum ada perubahan.' })
    await wrapper.trigger('focus')
    expect(reason.text).toBe('Belum ada perubahan.')
    await wrapper.trigger('blur')
    expect(reason.text).toBe('')

    await wrapper.trigger('mouseenter')
    expect(reason.text).toBe('Belum ada perubahan.')
    await wrapper.setProps({ disabled: false })
    expect(reason.text).toBe('')
  })

  it('loading: aria-busy, fokus bertahan, klik ganda diabaikan, tanpa alasan', async () => {
    const wrapper = button({ disabledReason: 'Alasan' })
    wrapper.element.focus()
    await wrapper.setProps({ loading: true })
    await wrapper.trigger('click')

    expect(document.activeElement).toBe(wrapper.element)
    expect(wrapper.attributes('aria-busy')).toBe('true')
    expect(wrapper.attributes('aria-disabled')).toBe('true')
    expect(wrapper.attributes('aria-describedby')).toBeUndefined()
    expect(onClick).not.toHaveBeenCalled()
  })

  it.each([
    ['loading', { loading: true }],
    ['nonaktif dengan alasan', { disabled: true, disabledReason: 'Alasan' }],
  ])('type=submit yang %s tidak mengirim form', async (_, props) => {
    const onSubmit = vi.fn((event) => event.preventDefault())
    const wrapper = mount(
      {
        components: { BaseButton },
        setup: () => ({ props, onSubmit }),
        template:
          '<form @submit="onSubmit"><BaseButton type="submit" v-bind="props">Kirim</BaseButton></form>',
      },
      { attachTo: document.body },
    )
    wrapper.find('button').element.click()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('tautan nonaktif: <a> tanpa href dengan role link', async () => {
    const wrapper = button({
      href: 'https://contoh.test',
      disabled: true,
      disabledReason: 'Alasan',
    })

    expect(wrapper.element.tagName).toBe('A')
    expect(wrapper.attributes()).toMatchObject({
      role: 'link',
      tabindex: '0',
      'aria-disabled': 'true',
    })
    expect(wrapper.attributes('href')).toBeUndefined()
    expect(wrapper.attributes('disabled')).toBeUndefined()
    await wrapper.trigger('click')
    expect(onClick).not.toHaveBeenCalled()
  })

  it('tautan RouterLink yang loading tidak berpindah halaman', async () => {
    const page = { template: '<div />' }
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: page },
        { path: '/lain', component: page },
      ],
    })
    await router.push('/')
    const wrapper = button({ to: '/lain', loading: true }, { global: { plugins: [router] } })
    await wrapper.trigger('click')
    expect(router.currentRoute.value.path).toBe('/')

    await wrapper.setProps({ loading: false })
    expect(wrapper.attributes('href')).toBe('/lain')
  })
})
