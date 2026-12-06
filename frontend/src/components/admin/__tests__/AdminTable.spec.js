import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import AdminTable from '../AdminTable.vue'

describe('AdminTable', () => {
  it('merender header kolom, sel bawaan, dan slot sel kustom', () => {
    const wrapper = mount(AdminTable, {
      props: {
        caption: 'Tabel contoh',
        columns: [
          { key: 'title', label: 'Judul' },
          { key: 'status', label: 'Status' },
          { key: 'actions', label: 'Aksi', align: 'right' },
        ],
        rows: [
          { id: 1, title: 'Gatra Tiket', status: 'published' },
          { id: 2, title: 'Kopi Kala' },
        ],
      },
      slots: {
        'cell-status': ({ value }) => `Status: ${value ?? 'kosong'}`,
        'cell-actions': ({ row }) => `Edit #${row.id}`,
      },
    })

    expect(wrapper.find('caption').text()).toBe('Tabel contoh')
    expect(wrapper.findAll('thead th').map((th) => th.text())).toEqual(['Judul', 'Status', 'Aksi'])
    expect(wrapper.findAll('thead th')[2].classes()).toContain('right')

    const rows = wrapper.findAll('tbody tr')
    expect(rows).toHaveLength(2)
    expect(rows[0].findAll('td').map((td) => td.text())).toEqual([
      'Gatra Tiket',
      'Status: published',
      'Edit #1',
    ])
    expect(rows[1].findAll('td')[1].text()).toBe('Status: kosong')
  })
})
