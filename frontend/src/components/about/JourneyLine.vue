<script setup>
import { ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import BaseButton from '@/components/BaseButton.vue'
import { useWalk } from '@/composables/useWalk'

/** Perjalanan sebagai garis waktu: pilih titik, geser di sepanjang garis, atau pakai panah. */
const props = defineProps({ items: { type: Array, required: true } })

const root = ref(null)
const line = ref(null)
const { active, select, onKey } = useWalk(root, () => props.items.length, 1300)

// Banyak peristiwa: garis bisa digulir ke samping, jadi peristiwa aktif dibawa ke tengah.
watch(active, (index) => {
  const li = line.value?.children[index]
  const box = line.value?.parentElement
  if (!dragging && li && box?.scrollWidth > box?.clientWidth) {
    box.scrollTo({ left: li.offsetLeft - box.clientWidth / 3, behavior: 'smooth' })
  }
})

const RAIL = 48 // tinggi area garis yang bisa digeser (px)
let dragging = false

function pick(event) {
  const rows = [...line.value.children]
  const at = rows.findIndex((li) => event.clientX < li.getBoundingClientRect().right)
  const index = at === -1 ? rows.length - 1 : at
  if (index !== active.value) select(index)
}
function onDown(event) {
  if (window.matchMedia('(max-width: 900px)').matches) return
  if (event.clientY - line.value.getBoundingClientRect().top > RAIL) return
  event.preventDefault()
  dragging = true
  line.value.setPointerCapture(event.pointerId)
  pick(event)
}
const onMove = (event) => dragging && pick(event)
const onUp = () => (dragging = false)
</script>

<template>
  <div ref="root" class="years">
    <div class="ctl">
      <BaseButton
        class="iconbtn"
        aria-label="Peristiwa sebelumnya"
        :disabled="active === 0"
        disabled-reason="Ini peristiwa pertama."
        @click="select(active - 1)"
      >
        <AppIcon name="arrowL" />
      </BaseButton>
      <BaseButton
        class="iconbtn"
        aria-label="Peristiwa berikutnya"
        :disabled="active === items.length - 1"
        disabled-reason="Ini peristiwa terakhir."
        @click="select(active + 1)"
      >
        <AppIcon name="arrowR" />
      </BaseButton>
    </div>
    <div class="scroller">
      <ol
        ref="line"
        :style="{ '--n': items.length }"
        @keydown="onKey"
        @pointerdown="onDown"
        @pointermove="onMove"
        @pointerup="onUp"
        @pointercancel="onUp"
      >
        <li
          v-for="(t, i) in items"
          :key="i"
          class="yr-i"
          :class="{ on: i === active, done: i < active }"
          @click="select(i)"
        >
          <i class="node" aria-hidden="true"></i>
          <div class="card">
            <h3>
              <button
                type="button"
                data-step
                :aria-expanded="i === active"
                :tabindex="i === active ? 0 : -1"
              >
                <b class="y">{{ t.year }}</b>
                <span class="t">{{ t.title }}</span>
              </button>
            </h3>
            <div v-if="t.text" class="more">
              <p>{{ t.text }}</p>
            </div>
          </div>
        </li>
      </ol>
    </div>
  </div>
</template>

<style scoped>
.years {
  --move: 0.6s var(--ease-out);
  position: relative;
  margin-top: 24px;
}
.ctl {
  position: absolute;
  right: 0;
  top: -92px;
  display: flex;
  gap: 8px;
}
.ctl .iconbtn {
  width: 48px;
  height: 48px;
  border: 1px solid var(--pane-edge);
  background: var(--pane);
  -webkit-backdrop-filter: var(--pane-blur);
  backdrop-filter: var(--pane-blur);
  box-shadow: var(--pane-shadow);
}
.scroller {
  overflow-x: auto;
  margin: 0 -22px -40px;
  padding: 0 22px 70px;
  scrollbar-width: none;
}
ol {
  display: flex;
  min-width: calc(var(--n) * 170px);
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  position: relative;
  flex: 1 1 0;
  min-width: 0;
  padding-top: 48px;
  cursor: pointer;
  transition: flex-grow var(--move);
}
li.on {
  flex-grow: 1.9;
}
/* Garis: dasar tipis, terisi tinta sampai peristiwa aktif */
li::before,
li::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: 23px;
  height: 2px;
  background: var(--color-line-strong);
}
li::after {
  height: 4px;
  top: 22px;
  background: var(--color-ink);
  transform: scaleX(0);
  transform-origin: left;
  transition: transform var(--move);
}
li.done::after {
  transform: none;
}
li:last-child::before {
  background: linear-gradient(90deg, var(--color-line-strong), transparent);
}
.node {
  position: absolute;
  z-index: 1;
  left: 0;
  top: 14px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 4px solid var(--color-line-strong);
  background: var(--color-bg);
  transition:
    transform var(--duration-slow) var(--ease-spring),
    background var(--duration-base),
    border-color var(--duration-base),
    box-shadow var(--duration-base);
}
li.done .node {
  background: var(--color-ink);
  border-color: var(--color-ink);
}
li.on .node {
  transform: scale(1.5);
  background: var(--color-accent-lime);
  border-color: light-dark(var(--palette-dark), var(--palette-paper));
  box-shadow: 0 0 0 7px color-mix(in srgb, var(--color-accent-lime) 50%, transparent);
}
.card {
  margin: 16px 16px 0 0;
  padding: 18px 20px 22px;
  min-height: 236px;
  border: 1px solid transparent;
  border-radius: 26px;
  transition:
    background var(--duration-slow),
    border-color var(--duration-slow),
    box-shadow var(--duration-slow);
}
li:not(.on) .card {
  padding-left: 0;
}
li.on .card {
  background: var(--pane);
  border-color: var(--pane-edge);
  box-shadow: var(--pane-shine), var(--pane-shadow);
}
h3 {
  font: inherit;
  letter-spacing: inherit;
}
button {
  color: inherit;
}
.card button {
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  text-align: left;
  cursor: pointer;
}
.y {
  display: block;
  font-size: clamp(44px, 5vw, 72px);
  font-weight: var(--weight-thin);
  letter-spacing: -0.055em;
  line-height: 1;
  color: var(--color-muted);
  transform-origin: left top;
  transition:
    font-weight var(--duration-slow),
    color var(--duration-base),
    font-size var(--move);
}
li.on .y {
  font-size: clamp(64px, 8.6vw, 124px);
  font-weight: var(--weight-black);
  color: var(--color-ink);
}
li:not(.on):hover .y {
  color: var(--color-ink);
}
.t {
  display: block;
  margin-top: 10px;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.2;
}
.more {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition:
    grid-template-rows var(--move),
    opacity var(--duration-base);
}
li.on .more {
  grid-template-rows: 1fr;
  opacity: 1;
}
.more p {
  overflow: hidden;
  margin: 0;
  padding-top: 6px;
  font-size: 17px;
  line-height: 1.5;
  max-width: 46ch;
  color: var(--color-muted);
  visibility: hidden;
}
li.on .more p {
  visibility: visible;
}

@media (min-width: 901px) {
  ol {
    user-select: none;
    -webkit-user-select: none;
    touch-action: pan-y;
  }
}
@media (max-width: 900px) {
  .ctl {
    display: none;
  }
  .scroller {
    overflow: visible;
    padding-bottom: 0;
    margin: 0;
  }
  ol {
    display: block;
    min-width: 0;
  }
  li {
    padding: 0 0 14px 40px;
  }
  li::before,
  li::after {
    left: 9px;
    right: auto;
    top: 30px;
    bottom: -30px;
    width: 2px;
    height: auto;
  }
  li::after {
    left: 8px;
    top: 30px;
    width: 4px;
    height: auto;
    transform: scaleY(0);
    transform-origin: top;
  }
  li:last-child::before {
    background: linear-gradient(var(--color-line-strong), transparent);
    bottom: 0;
  }
  .node {
    top: 22px;
  }
  .card,
  li:not(.on) .card {
    margin: 0;
    min-height: 0;
    padding: 12px 16px;
  }
  li.on .card {
    padding: 18px 18px 20px;
  }
  .y {
    font-size: 34px;
  }
  li.on .y {
    font-size: 68px;
  }
  .t {
    margin-top: 4px;
    font-size: 18px;
  }
}
@media (prefers-reduced-motion: reduce) {
  li,
  li::after,
  .node,
  .card,
  .y,
  .more {
    transition: none;
  }
}
</style>
