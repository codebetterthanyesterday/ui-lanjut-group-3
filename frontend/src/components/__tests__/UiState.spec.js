import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import UiState from '../UiState.vue'

const slots = { default: '<ul class="data"><li>Fathin</li></ul>' }
const mountState = (props, extraSlots = {}) =>
  mount(UiState, { props, slots: { ...slots, ...extraSlots } })

describe('UiState', () => {
  it('loading: skeleton baris sejumlah prop rows, data belum tampil', () => {
    const wrapper = mountState({ loading: true, rows: 3 })

    expect(wrapper.find('[aria-busy="true"]').exists()).toBe(true)
    expect(wrapper.findAll('.sk-row')).toHaveLength(3)
    expect(wrapper.find('.data').exists()).toBe(false)
  })

  it('skeleton="works" menampilkan kerangka kartu karya', () => {
    const wrapper = mountState({ loading: true, skeleton: 'works' })
    expect(wrapper.findAll('.sk-works > div')).toHaveLength(4)
  })

  it('error: judul, pesan dari objek error, dan tombol Coba lagi memicu retry', async () => {
    const wrapper = mountState({
      error: { status: 500, message: 'Terjadi kesalahan pada server.' },
      errorTitle: 'Gagal memuat anggota',
    })

    expect(wrapper.find('[role="alert"] h3').text()).toBe('Gagal memuat anggota')
    expect(wrapper.text()).toContain('Terjadi kesalahan pada server.')

    await wrapper.find('button').trigger('click')
    expect(wrapper.emitted('retry')).toHaveLength(1)
  })

  it('empty: judul, teks, dan slot empty-actions', () => {
    const wrapper = mountState(
      { empty: true, emptyTitle: 'Belum ada anggota', emptyText: 'Tambahkan dari dashboard.' },
      { 'empty-actions': '<a class="cta">Buka dashboard</a>' },
    )

    expect(wrapper.find('h3').text()).toBe('Belum ada anggota')
    expect(wrapper.find('.cta').exists()).toBe(true)
    expect(wrapper.find('.data').exists()).toBe(false)
  })

  it('sukses: slot default tampil', () => {
    const wrapper = mountState({})
    expect(wrapper.find('.data').text()).toBe('Fathin')
  })

  it('urutan prioritas: loading > error > empty', () => {
    expect(mountState({ loading: true, error: 'x', empty: true }).find('.sk-row').exists()).toBe(
      true,
    )
    expect(mountState({ error: 'Putus', empty: true }).find('[role="alert"]').exists()).toBe(true)
  })

  it('slot error bisa mengganti tampilan bawaan dan menerima fungsi retry', async () => {
    const wrapper = mountState(
      { error: 'x' },
      {
        error:
          '<template #error="{ retry }"><button class="mine" @click="retry">Ulangi</button></template>',
      },
    )
    await wrapper.find('.mine').trigger('click')
    expect(wrapper.emitted('retry')).toHaveLength(1)
  })
})
