import { computed, ref } from 'vue'
import { isEqual } from '@/content/diff'
import { normalizeLayout } from '@/content/layout'

/**
 * Susunan seksi halaman (E9-14, Modul 4): urutkan, sembunyikan, dan seret-lepas.
 * Seksi yang disembunyikan tidak dihapus; isinya tetap tersimpan.
 * @param {string[]} ids urutan bawaan seksi yang bisa diatur, mis. page.layout
 * @param {() => object} read baca susunan saat ini
 * @param {(layout: object) => void} write simpan susunan baru
 */
export function useSectionOrder(ids, read, write) {
  const layout = computed(() => normalizeLayout(ids, read()))
  const isDefault = computed(() => isEqual(layout.value, { order: ids, hidden: [] }))

  const isMovable = (id) => ids.includes(id)
  const isHidden = (id) => isMovable(id) && layout.value.hidden.includes(id)
  const position = (id) => layout.value.order.indexOf(id)

  function move(id, to) {
    const from = position(id)
    if (from < 0 || to < 0 || to >= ids.length || from === to) return
    const order = [...layout.value.order]
    order.splice(to, 0, ...order.splice(from, 1))
    write({ order, hidden: layout.value.hidden })
  }

  function toggle(id) {
    const hidden = isHidden(id)
      ? layout.value.hidden.filter((item) => item !== id)
      : [...layout.value.hidden, id]
    write({ order: layout.value.order, hidden })
  }

  function reset() {
    write({ order: [...ids], hidden: [] })
  }

  // ---- Seret-lepas (HTML5 drag & drop, pola yang sama dengan AdminTable) ----
  const dragging = ref(null)
  const over = ref(null)

  function onDragStart(event, id) {
    dragging.value = id
    event.dataTransfer?.setData('text/plain', id)
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
  }

  function onDragOver(event, id) {
    if (dragging.value === null || !isMovable(id)) return
    event.preventDefault()
    over.value = id
  }

  function onDragEnd() {
    dragging.value = null
    over.value = null
  }

  function onDrop(id) {
    if (dragging.value !== null && isMovable(id)) move(dragging.value, position(id))
    onDragEnd()
  }

  return {
    layout,
    isDefault,
    isMovable,
    isHidden,
    position,
    move,
    toggle,
    reset,
    dragging,
    over,
    onDragStart,
    onDragOver,
    onDragEnd,
    onDrop,
  }
}
