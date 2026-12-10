<script setup>
/**
 * Susunan seksi halaman (E9-14, Modul 3): geser untuk mengurutkan, saklar untuk
 * menyembunyikan. Seksi yang disembunyikan tidak dihapus; isinya tetap tersimpan
 * dan bisa ditampilkan lagi kapan saja.
 * Seret-lepas memakai pola HTML5 drag & drop yang sama dengan AdminTable (E5-08);
 * tombol naik/turun untuk keyboard dan layar sentuh.
 */
import { computed, ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { isEqual } from '@/content/diff'
import { normalizeLayout } from '@/content/layout'

const props = defineProps({
  /** Urutan bawaan seksi yang bisa diatur, mis. page.layout. */
  ids: { type: Array, required: true },
  /** Label tiap seksi, mis. page.sections. */
  sections: { type: Object, required: true },
})
const model = defineModel({ type: Object, default: () => ({ order: [], hidden: [] }) })

const layout = computed(() => normalizeLayout(props.ids, model.value))
const isDefault = computed(() => isEqual(layout.value, { order: props.ids, hidden: [] }))

function update(order, hidden) {
  model.value = { order, hidden }
}

function move(from, to) {
  if (to < 0 || to >= layout.value.order.length || from === to) return
  const order = [...layout.value.order]
  const [id] = order.splice(from, 1)
  order.splice(to, 0, id)
  update(order, layout.value.hidden)
}

function toggle(id) {
  const hidden = layout.value.hidden.includes(id)
    ? layout.value.hidden.filter((item) => item !== id)
    : [...layout.value.hidden, id]
  update(layout.value.order, hidden)
}

function reset() {
  update([...props.ids], [])
}

// ---- Seret-lepas ----
const dragIndex = ref(null)
const overIndex = ref(null)

function onDragStart(event, index) {
  dragIndex.value = index
  event.dataTransfer?.setData('text/plain', String(index))
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
}

function onDragOver(event, index) {
  if (dragIndex.value === null) return
  event.preventDefault()
  overIndex.value = index
}

function onDrop(index) {
  if (dragIndex.value !== null) move(dragIndex.value, index)
  onDragEnd()
}

function onDragEnd() {
  dragIndex.value = null
  overIndex.value = null
}
</script>

<template>
  <div class="section-order">
    <ol class="rows">
      <li
        v-for="(id, index) in layout.order"
        :key="id"
        class="row"
        :class="{
          off: layout.hidden.includes(id),
          dragging: dragIndex === index,
          over: overIndex === index && dragIndex !== index,
        }"
        draggable="true"
        :data-id="id"
        @dragstart="onDragStart($event, index)"
        @dragover="onDragOver($event, index)"
        @drop.prevent="onDrop(index)"
        @dragend="onDragEnd"
      >
        <AppIcon name="grip" :size="18" class="grip" />
        <span class="name">{{ sections[id]?.label ?? id }}</span>
        <span v-if="layout.hidden.includes(id)" class="tag">Disembunyikan</span>
        <button
          type="button"
          class="icon"
          :aria-label="`Naikkan ${sections[id]?.label ?? id}`"
          :disabled="index === 0"
          @click="move(index, index - 1)"
        >
          <AppIcon name="chevU" :size="16" />
        </button>
        <button
          type="button"
          class="icon"
          :aria-label="`Turunkan ${sections[id]?.label ?? id}`"
          :disabled="index === layout.order.length - 1"
          @click="move(index, index + 1)"
        >
          <AppIcon name="chevD" :size="16" />
        </button>
        <label class="show">
          <input type="checkbox" :checked="!layout.hidden.includes(id)" @change="toggle(id)" />
          Tampil
        </label>
      </li>
    </ol>
    <button v-if="!isDefault" type="button" class="reset" @click="reset">
      Kembalikan susunan bawaan
    </button>
  </div>
</template>

<style scoped>
.section-order {
  display: grid;
  gap: var(--space-2);
}

.rows {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: var(--space-2);
}

.row {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  border: 1.5px solid var(--color-line-strong);
  border-radius: var(--radius-lg);
  background: var(--color-bg);
  cursor: grab;
  transition:
    border-color var(--duration-fast),
    opacity var(--duration-fast);
}

.row.dragging {
  opacity: 0.5;
}

.row.over {
  border-color: var(--color-ink);
}

.row.off .name {
  color: var(--color-muted);
  text-decoration: line-through;
}

.grip {
  color: var(--color-muted);
  flex: none;
}

.name {
  flex: 1;
  min-width: 0;
  font-weight: var(--weight-bold);
}

.tag {
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
  color: var(--color-muted);
}

.icon {
  display: inline-grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 1px solid var(--color-line-strong);
  border-radius: 50%;
  background: none;
  color: var(--color-ink);
  cursor: pointer;
}

.icon:disabled {
  opacity: 0.35;
  cursor: default;
}

.show {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
  cursor: pointer;
}

.show input {
  accent-color: var(--color-ink);
}

.reset {
  justify-self: start;
  background: none;
  border: 0;
  padding: 0;
  color: var(--color-ink);
  text-decoration: underline;
  font: inherit;
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
  cursor: pointer;
}
</style>
