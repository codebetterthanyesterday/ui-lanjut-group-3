import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import FormField from '../FormField.vue'
import RichTextEditor from '../RichTextEditor.vue'
import EditorCore from '../rich-text/EditorCore.vue'

let wrapper
afterEach(() => wrapper?.unmount())

// EditorContent memasang area edit pada tick berikutnya.
async function open(props = {}) {
  wrapper = mount(EditorCore, { props, attachTo: document.body })
  await nextTick()
}
const tiptap = (w = wrapper) => w.findComponent({ name: 'EditorContent' }).props('editor')
const emitted = () => (wrapper.emitted('update:modelValue') ?? []).map(([value]) => value)
const button = (label) => wrapper.find(`[role="toolbar"] [aria-label="${label}"]`)
const area = () => wrapper.find('[role="textbox"]')

describe('RichTextEditor', () => {
  it('memuat editor secara malas dan meneruskan v-model', async () => {
    wrapper = mount(RichTextEditor, {
      props: { modelValue: 'halo', id: 'x' },
      attachTo: document.body,
    })
    expect(wrapper.find('[role="status"]').text()).toContain('Memuat editor')
    await vi.waitFor(() => expect(wrapper.find('[role="textbox"]').exists()).toBe(true))
    tiptap().commands.insertContentAt(1, 'A')
    expect(wrapper.emitted('update:modelValue')).toEqual([['Ahalo']])
  })

  it('tidak mengirim perubahan saat dibuka atau nilainya diganti dari luar', async () => {
    await open({ modelValue: '* a\n* b\n\n\n# Judul' })
    await flushPromises()
    await wrapper.setProps({ modelValue: 'satu\ndua' })
    await flushPromises()
    expect(area().html()).toContain('satu<br>dua')
    expect(emitted()).toEqual([])
  })

  it('mengirim nilai asli lagi setelah perubahan diurungkan', async () => {
    await open({ modelValue: '* a\n* b' })
    tiptap().commands.insertContentAt(3, 'X')
    expect(emitted()).toEqual(['- Xa\n- b'])
    await button('Urungkan').trigger('click')
    expect(emitted().at(-1)).toBe('* a\n* b')
    expect(button('Urungkan').attributes('aria-disabled')).toBe('true')
  })

  it('kursor awal ada di awal isi, jadi tombol mengikuti baris pertama', async () => {
    await open({ modelValue: '## Judul\n\n```\nkode\n```' })
    expect(button('Judul').attributes('aria-pressed')).toBe('true')
    expect(button('Blok kode').attributes('aria-pressed')).toBe('false')
  })

  it('kerangka hanya ditawarkan saat kosong dan bisa diurungkan', async () => {
    await open({ modelValue: '', outline: ['Tantangan', 'Hasil'] })
    const outline = () => wrapper.find('.outline')
    await outline().trigger('click')
    expect(emitted()).toEqual(['## Tantangan\n\n## Hasil'])
    expect(outline().exists()).toBe(false)
    tiptap().commands.insertContent('Isi')
    expect(emitted().at(-1)).toBe('## Tantangan\n\nIsi\n\n## Hasil')
    while (tiptap().can().undo()) tiptap().commands.undo()
    await nextTick()
    expect(emitted().at(-1)).toBe('')
    expect(outline().exists()).toBe(true)
  })

  it('Urungkan tidak kembali ke isi sebelum nilai diganti dari luar', async () => {
    await open({ modelValue: 'lama' })
    tiptap().commands.insertContentAt(1, 'X')
    await wrapper.setProps({ modelValue: 'baru' })
    await nextTick()
    expect(button('Urungkan').attributes('aria-disabled')).toBe('true')
    expect(area().text()).toBe('baru')
  })

  it('nilai yang dikirim lalu diterima kembali tidak membuat ulang editor', async () => {
    await open({ modelValue: 'a' })
    const before = tiptap()
    before.commands.insertContentAt(2, 'b')
    await wrapper.setProps({ modelValue: 'ab' })
    expect(tiptap()).toBe(before)
  })

  it('dokumen yang dikosongkan menghasilkan string kosong', async () => {
    await open({ modelValue: 'isi' })
    tiptap().commands.clearContent(true)
    expect(emitted()).toEqual([''])
  })

  it('menampilkan tombol sesuai mode', async () => {
    const labels = () =>
      wrapper.findAll('[role="toolbar"] button').map((b) => b.attributes('aria-label'))
    await open({ mode: 'compact' })
    expect(labels()).toEqual([
      'Tebal',
      'Miring',
      'Tautan',
      'Daftar',
      'Daftar bernomor',
      'Urungkan',
      'Ulangi',
    ])
    wrapper.unmount()
    await open()
    expect(labels()).toHaveLength(13)
  })

  it('tombol format mengubah pilihan dan menandai statusnya', async () => {
    await open({ modelValue: 'kata' })
    tiptap().commands.selectAll()
    await button('Tebal').trigger('click')
    expect(emitted().at(-1)).toBe('**kata**')
    expect(button('Tebal').attributes('aria-pressed')).toBe('true')
    expect(button('Garis pemisah').attributes('aria-pressed')).toBeUndefined()
    await button('Judul').trigger('click')
    expect(emitted().at(-1)).toBe('## **kata**')
  })

  it('toolbar punya satu perhentian Tab dan bisa dijelajahi dengan panah', async () => {
    await open({ mode: 'compact' })
    const stops = () =>
      wrapper.findAll('[role="toolbar"] [tabindex="0"]').map((b) => b.attributes('aria-label'))
    expect(stops()).toEqual(['Tebal'])
    await button('Tebal').trigger('keydown', { key: 'ArrowRight' })
    expect(stops()).toEqual(['Miring'])
    expect(document.activeElement).toBe(button('Miring').element)
    await button('Miring').trigger('keydown', { key: 'End' })
    await button('Ulangi').trigger('keydown', { key: 'ArrowRight' })
    expect(stops()).toEqual(['Tebal'])
  })

  it('memasang, memeriksa, dan menghapus tautan lewat isian sendiri', async () => {
    await open({ modelValue: 'situs' })
    tiptap().commands.selectAll()
    await button('Tautan').trigger('click')
    await nextTick()
    const input = wrapper.find('.link-row input')
    expect(document.activeElement).toBe(input.element)

    await input.setValue('javascript:alert(1)')
    await input.trigger('keydown', { key: 'Enter' })
    expect(wrapper.find('.link-row [role="alert"]').text()).toContain('https://')
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(emitted()).toEqual([])

    await input.setValue('contoh.com')
    await input.trigger('keydown', { key: 'Enter' })
    expect(emitted().at(-1)).toBe('[situs](https://contoh.com)')
    expect(wrapper.find('.link-row').exists()).toBe(false)

    await button('Tautan').trigger('click')
    expect(wrapper.find('.link-row input').element.value).toBe('https://contoh.com')
    await wrapper.findAll('.link-acts button')[1].trigger('click')
    expect(emitted().at(-1)).toBe('situs')
  })

  it('Esc menutup isian tautan tanpa menutup dialog di luarnya', async () => {
    await open({ modelValue: 'a' })
    const outer = vi.fn()
    document.body.addEventListener('keydown', outer)
    await button('Tautan').trigger('click')
    await wrapper.find('.link-row input').trigger('keydown', { key: 'Escape' })
    document.body.removeEventListener('keydown', outer)
    expect(wrapper.find('.link-row').exists()).toBe(false)
    expect(outer).not.toHaveBeenCalled()
  })

  it('menyisipkan alamat sebagai teks bila tidak ada yang dipilih', async () => {
    await open()
    await button('Tautan').trigger('click')
    await wrapper.find('.link-row input').setValue('contoh.com')
    await wrapper.find('.link-row input').trigger('keydown', { key: 'Enter' })
    expect(emitted().at(-1)).toBe('[contoh.com](https://contoh.com)')
  })

  it('menghitung panjang Markdown dan memberi tahu saat melebihi batas', async () => {
    await open({ modelValue: '**ab**', maxLength: 6 })
    expect(wrapper.find('.count').text()).toContain('6 / 6')
    tiptap().commands.insertContentAt(3, 'c')
    await nextTick()
    expect(wrapper.find('.count').classes()).toContain('over')
    expect(wrapper.find('.count [role="status"]').text()).toContain('melebihi')
  })

  it('placeholder hanya tampil saat kosong', async () => {
    await open({ placeholder: 'Tulis cerita' })
    expect(wrapper.find('.hint').text()).toBe('Tulis cerita')
    tiptap().commands.insertContent('a')
    await nextTick()
    expect(wrapper.find('.hint').exists()).toBe(false)
  })

  it('tidak bisa diubah saat disabled', async () => {
    await open({ modelValue: 'a', disabled: true })
    expect(area().attributes('contenteditable')).toBe('false')
    expect(area().attributes('aria-disabled')).toBe('true')
    await button('Tebal').trigger('click')
    expect(emitted()).toEqual([])
    await wrapper.setProps({ disabled: false })
    expect(area().attributes('contenteditable')).toBe('true')
    expect(emitted()).toEqual([])
  })

  it('terhubung dengan label dan galat FormField', async () => {
    const error = ref('')
    wrapper = mount(
      defineComponent(
        () => () =>
          h(
            FormField,
            { label: 'Cerita', forId: 'cerita', error: error.value },
            {
              default: (slot) =>
                h(EditorCore, {
                  id: slot.id,
                  invalid: slot.invalid,
                  describedBy: slot.describedBy,
                }),
            },
          ),
      ),
      { attachTo: document.body },
    )
    await nextTick()
    const label = wrapper.find('label')
    expect(area().attributes()).toMatchObject({
      id: 'cerita',
      'aria-multiline': 'true',
      'aria-invalid': 'false',
    })
    expect(area().attributes('aria-labelledby')).toBe(label.attributes('id'))

    await label.trigger('click')
    await vi.waitFor(() => expect(document.activeElement).toBe(area().element))

    error.value = 'Wajib diisi.'
    await nextTick()
    await nextTick()
    expect(area().attributes('aria-invalid')).toBe('true')
    expect(document.getElementById(area().attributes('aria-describedby')).textContent).toBe(
      'Wajib diisi.',
    )
  })
})
