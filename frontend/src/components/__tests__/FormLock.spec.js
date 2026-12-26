import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import FormLock from '../FormLock.vue'
import { useFormLock } from '@/composables/useFormLock'

const Probe = { setup: () => ({ locked: useFormLock() }), template: '<i>{{ locked }}</i>' }
const Host = {
  components: { FormLock, Probe },
  props: { locked: Boolean },
  template: `<FormLock :locked="locked"><input /><FormLock :locked="false"><Probe /></FormLock></FormLock>`,
}

describe('FormLock', () => {
  it('mengunci isian dan memberi tahu komponen di dalamnya, juga yang bersarang', async () => {
    const wrapper = mount(Host)
    expect(wrapper.find('i').text()).toBe('false')

    await wrapper.setProps({ locked: true })
    expect(wrapper.find('fieldset').element.disabled).toBe(true)
    expect(wrapper.find('i').text()).toBe('true')
  })

  it('mengembalikan fokus ke isian semula setelah terbuka lagi', async () => {
    const wrapper = mount(Host, { attachTo: document.body })
    const input = wrapper.find('input').element
    input.focus()
    await wrapper.setProps({ locked: true })
    input.blur()

    await wrapper.setProps({ locked: false })
    await nextTick()
    expect(document.activeElement).toBe(input)
    wrapper.unmount()
  })
})
