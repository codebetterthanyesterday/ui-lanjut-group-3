import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { useSectionOrder } from '../useSectionOrder'

const IDS = ['members', 'stack', 'featured']

function setup(initial = { order: IDS, hidden: [] }) {
  const layout = ref(initial)
  const order = useSectionOrder(
    IDS,
    () => layout.value,
    (next) => (layout.value = next),
  )
  return { layout, order }
}

describe('useSectionOrder', () => {
  it('memindahkan seksi dan mengabaikan posisi di luar batas', () => {
    const { layout, order } = setup()
    order.move('members', 1)
    expect(layout.value).toEqual({ order: ['stack', 'members', 'featured'], hidden: [] })
    order.move('stack', -1)
    order.move('featured', 3)
    expect(layout.value.order).toEqual(['stack', 'members', 'featured'])
  })

  it('menyembunyikan lalu menampilkan lagi', () => {
    const { layout, order } = setup()
    order.toggle('stack')
    expect(layout.value.hidden).toEqual(['stack'])
    expect(order.isHidden('stack')).toBe(true)
    order.toggle('stack')
    expect(layout.value.hidden).toEqual([])
  })

  it('seret-lepas memindahkan seksi', () => {
    const { layout, order } = setup()
    const event = { dataTransfer: { setData() {} }, preventDefault() {} }
    order.onDragStart(event, 'featured')
    order.onDragOver(event, 'members')
    expect(order.over.value).toBe('members')
    order.onDrop('members')
    expect(layout.value.order).toEqual(['featured', 'members', 'stack'])
    expect(order.dragging.value).toBe(null)
  })

  it('mengenali dan mengembalikan susunan bawaan', () => {
    const { layout, order } = setup({ order: ['featured', 'members', 'stack'], hidden: ['stack'] })
    expect(order.isDefault.value).toBe(false)
    order.reset()
    expect(layout.value).toEqual({ order: IDS, hidden: [] })
    expect(order.isDefault.value).toBe(true)
  })
})
