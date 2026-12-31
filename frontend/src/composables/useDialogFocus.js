import { nextTick } from 'vue'

// Penjaga fokus dikecualikan: memfokuskannya akan memanggil penjaga di ujung lain tanpa henti.
const FOCUSABLE =
  'a[href], button, input, select, textarea, iframe, [contenteditable="true"], [tabindex]:not([data-focus-guard])'

// Dialog yang sudah ditutup bisa masih ada di DOM selama animasi keluar.
const closed = new WeakSet()
// Dialog -> elemen yang membukanya, lalu pembuka dialog sebelumnya bila dialog bertumpuk.
const openers = new WeakMap()

/** Aksi di ActionMenu ikut tersembunyi bersama menunya, jadi fokus kembali ke tombol menunya. */
function visibleOpener(element) {
  const menu = element?.closest?.('[popover]')
  return menu ? document.querySelector(`[popovertarget="${menu.id}"]`) : element
}

function canReturnTo(element) {
  if (!element?.isConnected || element === document.body) return false
  const dialog = element.closest('[role="dialog"]')
  return !dialog || !closed.has(dialog)
}

/**
 * Fokus keyboard untuk dialog modal (Modul 4):
 * - enter() memindahkan fokus ke dialog dan mengingat elemen pembukanya.
 * - leave() mengembalikan fokus ke pembuka itu, kecuali fokus sudah dipindahkan ke tempat lain.
 * - focusFirst()/focusLast() dipasang di dua penjaga fokus (data-focus-guard) di awal dan akhir
 *   dialog, supaya Tab dan Shift+Tab berputar di dalamnya.
 *
 * @param dialog ref ke elemen dialog (role="dialog", tabindex="-1")
 */
export function useDialogFocus(dialog) {
  let element = null

  function enter() {
    const from = document.activeElement
    const outer = from?.closest?.('[role="dialog"]')
    const chain = [from, ...(openers.get(outer) ?? [])]
    nextTick(() => {
      element = dialog.value
      if (!element) return
      // Dialog sebelumnya bisa baru saja mengembalikan fokus ke pembukanya.
      openers.set(element, [...chain, document.activeElement])
      element.focus({ preventScroll: true })
    })
  }

  function leave() {
    const leaving = element
    element = null
    if (!leaving) return
    closed.add(leaving)
    nextTick(() => {
      const current = document.activeElement
      if (current && current !== document.body && !leaving.contains(current)) return
      for (const opener of openers.get(leaving)) {
        const target = visibleOpener(opener)
        if (!canReturnTo(target)) continue
        target.focus({ preventScroll: true })
        if (document.activeElement === target) return
      }
    })
  }

  // Elemen yang nonaktif atau tersembunyi menolak focus(), jadi cukup dicoba berurutan.
  function focusEdge(elements) {
    for (const item of elements) {
      if (item.tabIndex < 0) continue
      item.focus()
      if (document.activeElement === item) return
    }
    dialog.value?.focus()
  }

  const candidates = () => [...(dialog.value?.querySelectorAll(FOCUSABLE) ?? [])]

  return {
    enter,
    leave,
    focusFirst: () => focusEdge(candidates()),
    focusLast: () => focusEdge(candidates().reverse()),
  }
}
