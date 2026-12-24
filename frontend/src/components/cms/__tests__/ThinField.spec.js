import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import CmsField from '../CmsField.vue'
import ThinText from '@/components/ThinText.vue'
import { thinText } from '@/content/fields'

let wrapper
let editor
beforeEach(() => document.body.replaceChildren())
afterEach(() => wrapper.unmount())

async function open(value) {
  wrapper = mount(CmsField, {
    props: {
      field: thinText('Manifesto', 500),
      path: 'intro.manifesto',
      defaultValue: 'bawaan',
      modelValue: value,
      'onUpdate:modelValue': (modelValue) => wrapper.setProps({ modelValue }),
    },
    attachTo: document.body,
  })
  await vi.waitFor(() => expect(wrapper.find('[role=textbox]').exists()).toBe(true))
  editor = wrapper.find('[role=textbox]').element.editor
}
const value = () => wrapper.props('modelValue')
const button = () => wrapper.find('[role=toolbar] button')
/** Pilih teks `part`, lalu tekan tombol. */
async function toggle(part) {
  const from = editor.state.doc.textContent.indexOf(part) + 1
  editor.commands.setTextSelection({ from, to: from + part.length })
  await button().trigger('click')
}
/** Yang terlihat di isian harus sama dengan di situs. */
function expectSameOnSite() {
  const site = mount({ render: () => h('p', [h(ThinText, { text: value() })]) }).element
  const parts = (root) => [...root.querySelectorAll('.thin')].map((el) => el.textContent.trim())
  expect(site.textContent).toBe(editor.state.doc.textContent)
  expect(parts(site)).toEqual(parts(wrapper.element))
}

describe('ThinField (E14-05)', () => {
  it('membuka isi lama tidak mengubah nilainya', async () => {
    await open('Baris _satu_\nlalu _ dua _')
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    expect(wrapper.findAll('[role=textbox] .thin').map((el) => el.text())).toEqual(['satu', 'dua'])
    expect(wrapper.find('.count').text()).toBe('25 / 500')
    expect(wrapper.findAll('[role=toolbar] button')).toHaveLength(1)
  })

  it('satu tombol menipiskan dan mengembalikan kata, tanpa spasi di tepinya', async () => {
    await open('Kode yang rapi sekali')
    await toggle(' rapi ')
    expect(value()).toBe('Kode yang _rapi_ sekali')
    expect(button().attributes('aria-pressed')).toBe('true')
    expectSameOnSite()
    await toggle('rapi ')
    expect(value()).toBe('Kode yang rapi sekali')
  })

  it('pilihan yang sebagian sudah tipis menjadi tipis seluruhnya', async () => {
    await open('Kode _yang_ rapi')
    await toggle('yang rapi')
    expect(value()).toBe('Kode _yang rapi_')
    await toggle('yang')
    expect(value()).toBe('Kode yang _rapi_')
    expectSameOnSite()
  })

  it('dua kata tipis yang dipisah spasi biasa dikembalikan dengan sekali tekan', async () => {
    await open('Kode _yang_ _rapi_ sekali')
    await toggle('yang rapi')
    expect(value()).toBe('Kode yang rapi sekali')
  })

  it('garis bawah dari teks tidak menjadi penanda', async () => {
    await open('nama_file dan kata')
    await toggle('kata')
    expect(value()).not.toContain('\\')
    expectSameOnSite()
    editor.commands.insertContentAt(1, 'snake_case *x* ')
    await nextTick()
    expect(value()).toContain('*x*')
    expectSameOnSite()
  })

  it('tetap satu paragraf saat Enter ditekan atau teks berbaris ditempel', async () => {
    await open('a')
    editor.commands.setTextSelection(2)
    await wrapper.find('[role=textbox]').trigger('keydown', { key: 'Enter' })
    expect(editor.state.doc.childCount).toBe(1)
    vi.stubGlobal('ClipboardEvent', class extends Event {})
    editor.view.pasteHTML('<p> b <b>c</b></p><ul><li>d <span class="thin">e</span></li></ul>')
    vi.unstubAllGlobals()
    await nextTick()
    expect(editor.state.doc.childCount).toBe(1)
    expect(value()).toMatch(/^a ?b c d _e_$/)
  })

  it('mengikuti nilai dari luar, misalnya Kembalikan ke bawaan', async () => {
    await open('lama')
    await wrapper.find('.reset').trigger('click')
    expect(value()).toBe('bawaan')
    await vi.waitFor(() => expect(wrapper.find('[role=textbox]').text()).toBe('bawaan'))
  })
})
