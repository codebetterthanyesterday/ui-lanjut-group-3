<script setup>
/**
 * Menu aksi panel (Modul 3): tombol pemicu + daftar aksi yang mengambang.
 * Memakai atribut `popover` bawaan browser, jadi klik di luar dan tombol Esc sudah ditangani
 * dan menu tidak pernah terpotong oleh wadahnya. JavaScript hanya menghitung posisinya.
 *
 * Props : label (nama aksesibel pemicu), icon, align ('end' | 'start')
 *         busy (aksi baris sedang berjalan: pemicu menampilkan spinner)
 * Slot  : trigger (isi tombol pemicu), default (tombol/tautan aksi). Item yang nonaktif tapi perlu alasan
 *         memakai BaseButton, sehingga tetap bisa dicapai panah keyboard.
 */
import { ref, useId } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import BaseButton from '@/components/BaseButton.vue'

defineOptions({ inheritAttrs: false })
const props = defineProps({
  label: { type: String, required: true },
  icon: { type: String, default: 'dots' },
  align: { type: String, default: 'end' },
  triggerClass: { type: String, default: 'iconbtn' },
  disabled: { type: Boolean, default: false },
  disabledReason: { type: String, default: '' },
  busy: { type: Boolean, default: false },
})

const GAP = 6
const EDGE = 8
const id = `menu-${useId()}`
const trigger = ref(null)
const menu = ref(null)
const open = ref(false)

function place() {
  const from = trigger.value.$el.getBoundingClientRect()
  const { offsetWidth: width, offsetHeight: height } = menu.value
  const left = props.align === 'end' ? from.right - width : from.left
  const below = from.bottom + GAP
  const top = below + height > window.innerHeight - EDGE ? from.top - height - GAP : below
  menu.value.style.left = `${Math.max(EDGE, Math.min(left, window.innerWidth - width - EDGE))}px`
  menu.value.style.top = `${Math.max(EDGE, top)}px`
}

function onToggle(event) {
  open.value = event.newState === 'open'
  if (open.value) {
    place()
    window.addEventListener('scroll', close, { once: true, passive: true })
  } else {
    window.removeEventListener('scroll', close)
  }
}

function close() {
  if (open.value) menu.value?.hidePopover?.()
}

/** Panah bawah dari pemicu: buka menu lalu masuk ke aksi pertama. */
function enter(event) {
  if (props.disabled || props.busy) return
  if (!open.value) menu.value.showPopover?.()
  onArrow(event, 1)
}

/** Panah atas/bawah berpindah antaraksi, seperti menu desktop. */
function onArrow(event, step) {
  const items = [...menu.value.querySelectorAll('a, button:not(:disabled)')]
  const next = items.indexOf(document.activeElement) + step
  items[(next + items.length) % items.length]?.focus()
  event.preventDefault()
}

defineExpose({ close })
</script>

<template>
  <BaseButton
    ref="trigger"
    v-bind="$attrs"
    :class="triggerClass"
    :popovertarget="id"
    :aria-label="label"
    :aria-expanded="open"
    :disabled="disabled"
    :disabled-reason="disabledReason"
    :loading="busy"
    @keydown.down.prevent="enter"
  >
    <span v-if="busy" class="menu-spin" aria-hidden="true"></span>
    <slot v-else name="trigger"><AppIcon :name="icon" :stroke-width="3" /></slot>
  </BaseButton>
  <div
    :id="id"
    ref="menu"
    popover="auto"
    class="action-menu"
    :class="{ placed: open }"
    @toggle="onToggle"
    @click="close"
    @keydown.down="onArrow($event, 1)"
    @keydown.up="onArrow($event, -1)"
  >
    <slot />
  </div>
</template>

<style scoped>
.action-menu {
  position: fixed;
  inset: auto;
  margin: 0;
  min-width: 216px;
  max-width: calc(100vw - 16px);
  max-height: calc(100dvh - 16px);
  overflow-y: auto;
  padding: 6px;
  border: 1px solid var(--glass-edge);
  border-radius: var(--radius-xl);
  background: var(--glass-pop);
  color: var(--color-ink);
  box-shadow: var(--glass-shadow);
  -webkit-backdrop-filter: var(--glass-filter);
  backdrop-filter: var(--glass-filter);
  opacity: 0;
}

.menu-spin {
  width: 18px;
  height: 18px;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: menu-spin 0.7s linear infinite;
}

@keyframes menu-spin {
  to {
    transform: rotate(360deg);
  }
}

.action-menu.placed {
  opacity: 1;
  transition: opacity var(--duration-fast);
}

@media (prefers-reduced-transparency: reduce) {
  .action-menu {
    background: var(--panel-field);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
}
</style>
