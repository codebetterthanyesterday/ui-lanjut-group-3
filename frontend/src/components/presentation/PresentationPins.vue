<script setup>
/** Penanda modul yang menempel di elemen halaman. Posisi mengikuti scroll dan ukuran layar. */
import { onMounted, onUnmounted, shallowRef } from 'vue'

const props = defineProps({
  items: { type: Array, required: true },
  focusId: { type: String, default: null },
})
const emit = defineEmits(['pick'])

const spots = shallowRef([])
let frame = 0
let last = ''

const visible = (el) => {
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0 ? r : null
}

function measure() {
  frame = requestAnimationFrame(measure)
  const found = new Map()
  if (!document.querySelector('.scrim')) {
    const right = document.documentElement.clientWidth - pushWidth()
    for (const item of props.items) {
      for (const el of document.querySelectorAll(item.sel)) {
        const r = visible(el)
        if (!r) continue
        const group = found.get(el) ?? {
          x: Math.round(Math.max(4, r.left)),
          y: Math.round(r.top),
          w: Math.round(Math.min(right - 4, r.right) - Math.max(4, r.left)),
          h: Math.round(r.height),
          mats: [],
          bar: Boolean(el.closest('.hdr, .admin-rail')),
          panel: Boolean(el.closest('.admin-layout')),
        }
        group.mats.push(item)
        found.set(el, group)
        break
      }
    }
  }
  // Penanda di sudut kiri atas; bila dua penanda berdekatan, yang kedua digeser ke kanan.
  const placed = []
  const list = [...found.values()].filter(
    (g) => g.bar || (g.y + g.h > (g.panel ? 20 : 100) && g.y < innerHeight - 20),
  )
  for (const g of list) {
    const top = g.y - (g.h < 90 ? 24 : 16)
    g.py =
      g.bar && g.h < 90 ? g.y + g.h + 8 : g.bar ? g.y + g.h * 0.6 : Math.max(g.panel ? 6 : 76, top)
    const width = g.mats.reduce(
      (sum, m) => sum + 74 + (m.id === props.focusId ? m.title.length * 7.6 : 0),
      0,
    )
    const edge = document.documentElement.clientWidth - pushWidth()
    g.px = Math.max(4, Math.min(g.x + 4, edge - width - 16))
    while (
      placed.some((p) => Math.abs(p.py - g.py) < 32 && g.px < p.px + p.width && p.px < g.px + width)
    )
      g.px += 12
    g.width = width
    placed.push(g)
  }
  const next = JSON.stringify(list)
  if (next !== last) {
    last = next
    spots.value = list
  }
}
function pushWidth() {
  return parseFloat(getComputedStyle(document.body).paddingRight) || 0
}
onMounted(measure)
onUnmounted(() => cancelAnimationFrame(frame))
</script>

<template>
  <div class="pins">
    <template v-for="g in spots" :key="g.mats[0].id">
      <span
        v-if="g.mats.some((m) => m.id === focusId)"
        class="ring"
        :style="{
          transform: `translate(${g.x - 6}px, ${g.y - 6}px)`,
          width: g.w + 12 + 'px',
          height: g.h + 12 + 'px',
        }"
      ></span>
      <div class="group" :style="{ transform: `translate(${g.px}px, ${g.py}px)` }">
        <button
          v-for="m in g.mats"
          :key="m.id"
          type="button"
          class="pin"
          :class="{ on: m.id === focusId }"
          :aria-label="`Modul ${m.m}: ${m.title}`"
          @click="emit('pick', m)"
        >
          Modul {{ m.m }}<span class="name">{{ m.title }}</span>
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.pins {
  position: fixed;
  inset: 0;
  z-index: 60;
  pointer-events: none;
  overflow: clip;
}
.group {
  position: absolute;
  display: flex;
  gap: 4px;
}
.ring {
  position: absolute;
  border: 3px solid #a9ad2e;
  border-radius: 18px;
  box-shadow: 0 0 0 5px rgb(239 240 163 / 0.45);
}
.pin {
  pointer-events: auto;
  position: relative;
  display: flex;
  align-items: center;
  height: 30px;
  padding: 0 11px;
  border: 2px solid var(--palette-lime);
  border-radius: 99px;
  background: var(--palette-dark);
  color: var(--palette-lime);
  font: 700 13px/1 var(--font-sans);
  white-space: nowrap;
  cursor: pointer;
}
.pin::before {
  content: '';
  position: absolute;
  inset: -8px -3px;
}
.name {
  max-width: 0;
  overflow: hidden;
  color: #fff;
  font-weight: 600;
  transition:
    max-width 0.35s var(--ease-out),
    margin 0.35s var(--ease-out);
}
.pin:is(:hover, .on) {
  z-index: 1;
}
.pin.on {
  background: var(--palette-lime);
  color: var(--palette-dark);
  border-color: var(--palette-dark);
}
.pin.on .name {
  color: inherit;
}
.pin:is(:hover, :focus-visible, .on) .name {
  max-width: 280px;
  margin-left: 7px;
}
.pin:focus-visible {
  outline: 3px solid var(--color-ink);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  .name {
    transition: none;
  }
}
</style>
