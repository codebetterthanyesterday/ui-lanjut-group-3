import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import RepeaterField from '../RepeaterField.vue'

function mountRepeater(initial = []) {
  const Wrapper = {
    components: { RepeaterField },
    setup() {
      const items = ref(initial)
      const createItem = () => ({ period: '2026', title: 'Peran baru', org: "3's Studio" })
      return { items, createItem }
    },
    template: `
      <RepeaterField
        v-model="items"
        :create-item="createItem"
        add-label="Tambah pengalaman"
        :item-title="(it) => it.title || 'Kosong'"
      >
        <template #default="{ item, update }">
          <input
            class="title-input"
            :value="item.title"
            @input="update({ title: $event.target.value })"
          />
        </template>
      </RepeaterField>
    `,
  }
  return mount(Wrapper)
}

describe('RepeaterField', () => {
  it('menampilkan empty text saat kosong dan menambah item baru', async () => {
    const wrapper = mountRepeater()
    expect(wrapper.text()).toContain('Belum ada item ditambahkan.')

    await wrapper.find('button').trigger('click')
    expect(wrapper.findAll('.rep-row')).toHaveLength(1)
    expect(wrapper.find('.rep-title').text()).toBe('Peran baru')
  })

  it('mengubah, menggeser urutan naik/turun, dan menghapus baris', async () => {
    const wrapper = mountRepeater([
      { id: 1, title: 'Pertama' },
      { id: 2, title: 'Kedua' },
      { id: 3, title: 'Ketiga' },
    ])

    // Edit baris pertama
    await wrapper.findAll('.title-input')[0].setValue('Pertama Diedit')
    expect(wrapper.findAll('.rep-title')[0].text()).toBe('Pertama Diedit')

    // Tombol naik pada baris pertama disabled, tombol turun memindahkan ke posisi 2
    const rows = wrapper.findAll('.rep-row')
    expect(rows[0].find('button[aria-label="Naikkan urutan"]').attributes('aria-disabled')).toBe(
      'true',
    )
    expect(rows[2].find('button[aria-label="Turunkan urutan"]').attributes('aria-disabled')).toBe(
      'true',
    )

    await rows[0].find('button[aria-label="Turunkan urutan"]').trigger('click')
    expect(wrapper.findAll('.rep-title').map((el) => el.text())).toEqual([
      'Kedua',
      'Pertama Diedit',
      'Ketiga',
    ])

    // Naikkan baris terakhir ke tengah
    await wrapper
      .findAll('.rep-row')[2]
      .find('button[aria-label="Naikkan urutan"]')
      .trigger('click')
    expect(wrapper.findAll('.rep-title').map((el) => el.text())).toEqual([
      'Kedua',
      'Ketiga',
      'Pertama Diedit',
    ])

    // Hapus baris tengah
    await wrapper.findAll('.rep-row')[1].find('button[aria-label="Hapus baris"]').trigger('click')
    expect(wrapper.findAll('.rep-title').map((el) => el.text())).toEqual([
      'Kedua',
      'Pertama Diedit',
    ])
  })

  it('collapsible: baris tertutup menampilkan ringkasan dan terbuka bila isiannya galat', async () => {
    const wrapper = mount(RepeaterField, {
      props: {
        modelValue: [
          { _key: 'a', role: 'Desainer' },
          { _key: 'b', role: '' },
        ],
        collapsible: true,
        itemTitle: (item) => item.role || 'Pengalaman baru',
        itemNote: () => '3’s Studio',
        itemInvalid: (item) => !item.role,
      },
    })
    const toggles = wrapper.findAll('.rep-toggle')
    expect(toggles.map((toggle) => toggle.attributes('aria-expanded'))).toEqual(['false', 'true'])
    expect(toggles[0].text()).toContain('3’s Studio')

    await toggles[0].trigger('click')
    expect(toggles[0].attributes('aria-expanded')).toBe('true')
  })
})
