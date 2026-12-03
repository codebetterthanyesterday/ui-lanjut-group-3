import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import AppToast from '../AppToast.vue'
import { useToast, TOAST_DURATION, TOAST_ACTION_DURATION } from '@/composables/useToast'

const { toasts, toast } = useToast()

beforeEach(() => {
  vi.useFakeTimers()
  toasts.value = []
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useToast + AppToast', () => {
  it('toast() menampilkan pesan lalu hilang sendiri', async () => {
    const wrapper = mount(AppToast)
    toast('Proyek disimpan')
    await nextTick()

    expect(wrapper.find('.toast').text()).toContain('Proyek disimpan')

    vi.advanceTimersByTime(TOAST_DURATION)
    expect(toasts.value).toHaveLength(0)
  })

  it('opsi bad memberi gaya peringatan', async () => {
    const wrapper = mount(AppToast)
    toast('Gagal menyimpan', { bad: true })
    await nextTick()

    expect(wrapper.find('.toast').classes()).toContain('bad')
  })

  it('tombol aksi (Urungkan) menjalankan callback lalu menutup toast', async () => {
    const restore = vi.fn()
    const wrapper = mount(AppToast)
    toast('Anggota dihapus', { action: { label: 'Urungkan', onClick: restore } })
    await nextTick()

    const btn = wrapper.find('.act')
    expect(btn.text()).toBe('Urungkan')
    await btn.trigger('click')

    expect(restore).toHaveBeenCalledOnce()
    expect(toasts.value).toHaveLength(0)
  })

  it('toast dengan aksi tampil lebih lama agar sempat diklik', () => {
    toast('Pesan dihapus', { action: { label: 'Urungkan', onClick: () => {} } })

    vi.advanceTimersByTime(TOAST_DURATION)
    expect(toasts.value).toHaveLength(1)
    vi.advanceTimersByTime(TOAST_ACTION_DURATION - TOAST_DURATION)
    expect(toasts.value).toHaveLength(0)
  })
})
