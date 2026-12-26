import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { mount } from '@vue/test-utils'
import { useFormState } from '../useFormState'
import { useRowActions } from '../useRowActions'
import { providePendingUploads, reportUpload } from '../usePendingUploads'

function deferred() {
  let resolve, reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('useFormState', () => {
  it('klik ganda hanya menjalankan aksi sekali dan menandai aksi yang berjalan', async () => {
    const wait = deferred()
    const task = vi.fn(() => wait.promise)
    const form = useFormState()

    const first = form.run('simpan', task)
    const second = form.run('terbitkan', task)

    expect(task).toHaveBeenCalledOnce()
    expect(form.submitting.value).toBe(true)
    expect(form.isRunning('simpan')).toBe(true)
    expect(form.isRunning('terbitkan')).toBe(false)

    wait.resolve('ok')
    expect(await first).toBe('ok')
    expect(await second).toBeUndefined()
    expect(form.submitting.value).toBe(false)
  })

  it('terbuka lagi setelah aksi gagal', async () => {
    const form = useFormState()
    await expect(form.run('simpan', () => Promise.reject(new Error('gagal')))).rejects.toThrow(
      'gagal',
    )
    expect(form.submitting.value).toBe(false)
  })

  it('saveReason mengikuti ada tidaknya perubahan', () => {
    const dirty = ref(false)
    const form = useFormState({ dirty, valid: () => false })
    expect(form.saveReason.value).toMatch(/Belum ada perubahan/)
    expect(form.valid.value).toBe(false)
    dirty.value = true
    expect(form.saveReason.value).toBe('')
  })
})

describe('useRowActions', () => {
  it('mengunci satu baris tanpa mengganggu baris lain', async () => {
    const wait = deferred()
    const rows = useRowActions()
    const other = vi.fn()

    const first = rows.run(1, () => wait.promise, 'hapus')
    await rows.run(1, other)
    expect(other).not.toHaveBeenCalled()
    await rows.run(2, other)
    expect(other).toHaveBeenCalledOnce()

    expect(rows.isBusy(1)).toBe(true)
    expect(rows.isRunning(1, 'hapus')).toBe(true)
    expect(rows.isBusy(2)).toBe(false)
    wait.resolve()
    await first
    expect(rows.anyBusy.value).toBe(false)
  })
})

describe('usePendingUploads', () => {
  it('menghitung unggahan anak dan melepasnya saat anak dibongkar', async () => {
    const active = ref(false)
    const Child = { setup: () => (reportUpload(active), {}), template: '<i />' }
    const wrapper = mount({
      components: { Child },
      setup: () => ({ show: ref(true), ...providePendingUploads() }),
      template: '<Child v-if="show" /><b>{{ uploading }}</b>',
    })
    expect(wrapper.find('b').text()).toBe('false')
    active.value = true
    await wrapper.vm.$nextTick()
    expect(wrapper.vm.uploading).toBe(true)
    wrapper.vm.show = false
    await wrapper.vm.$nextTick()
    expect(wrapper.vm.uploading).toBe(false)
  })
})
