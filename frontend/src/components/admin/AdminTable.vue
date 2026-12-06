<script setup>
import { ref } from 'vue'

/**
 * Tabel admin serbaguna dengan slot sel per kolom (#cell-<key>) dan dukungan drag-and-drop baris.
 * Dipakai oleh CMS proyek (E3-07, E5-08), CMS anggota (E5-06, E5-08), dan kotak pesan (E6-06).
 */
const props = defineProps({
  columns: { type: Array, required: true },
  rows: { type: Array, required: true },
  rowKey: { type: [String, Function], default: 'id' },
  caption: { type: String, default: '' },
  rowClass: { type: Function, default: null },
  draggableRows: { type: [Boolean, Function], default: false },
})

const emit = defineEmits(['reorder'])

const dragIndex = ref(null)
const overIndex = ref(null)

function keyFor(row, index) {
  if (typeof props.rowKey === 'function') return props.rowKey(row, index)
  return row?.[props.rowKey] ?? index
}

function isRowDraggable(row, index) {
  if (typeof props.draggableRows === 'function') return Boolean(props.draggableRows(row, index))
  return Boolean(props.draggableRows)
}

function onDragStart(event, row, index) {
  if (!isRowDraggable(row, index)) {
    event.preventDefault()
    return
  }
  dragIndex.value = index
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', String(index))
  }
}

function onDragOver(event, row, index) {
  if (dragIndex.value === null || !isRowDraggable(row, index)) return
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
  overIndex.value = index
}

function onDrop(event, row, index) {
  if (!isRowDraggable(row, index)) return
  event.preventDefault()
  const rawFrom = event.dataTransfer?.getData('text/plain')
  const fromIndex = dragIndex.value ?? (rawFrom !== '' && rawFrom != null ? Number(rawFrom) : null)
  const toIndex = index
  dragIndex.value = null
  overIndex.value = null

  if (fromIndex == null || Number.isNaN(fromIndex) || fromIndex === toIndex) return
  if (!isRowDraggable(props.rows[fromIndex], fromIndex)) return
  emit('reorder', { fromIndex, toIndex })
}

function onDragEnd() {
  dragIndex.value = null
  overIndex.value = null
}

function rowClasses(row, index) {
  return [
    props.rowClass ? props.rowClass(row, index) : null,
    isRowDraggable(row, index) ? 'is-draggable' : null,
    dragIndex.value === index ? 'is-dragging' : null,
    overIndex.value === index && dragIndex.value !== index ? 'is-drag-over' : null,
  ]
}
</script>

<template>
  <div class="table-wrap">
    <table class="admin-table">
      <caption v-if="caption" class="sr-only">
        {{
          caption
        }}
      </caption>
      <thead>
        <tr>
          <th
            v-for="col in columns"
            :key="col.key"
            scope="col"
            :class="{ right: col.align === 'right', center: col.align === 'center' }"
            :style="col.width ? { width: col.width } : undefined"
          >
            {{ col.label }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(row, index) in rows"
          :key="keyFor(row, index)"
          :class="rowClasses(row, index)"
          :draggable="isRowDraggable(row, index)"
          @dragstart="onDragStart($event, row, index)"
          @dragover="onDragOver($event, row, index)"
          @drop="onDrop($event, row, index)"
          @dragend="onDragEnd"
        >
          <td
            v-for="col in columns"
            :key="col.key"
            :class="{ right: col.align === 'right', center: col.align === 'center' }"
          >
            <slot :name="`cell-${col.key}`" :row="row" :value="row?.[col.key]" :index="index">
              {{ row?.[col.key] ?? '—' }}
            </slot>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.table-wrap {
  width: 100%;
  overflow-x: auto;
  border-top: 1.5px solid var(--color-ink);
}

.admin-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
}

th {
  padding: 12px 10px;
  font-size: var(--text-xs);
  font-weight: var(--weight-bold);
  letter-spacing: 0.02em;
  text-transform: uppercase;
  color: var(--color-muted);
  border-bottom: 1px solid var(--color-line-strong);
  white-space: nowrap;
}

td {
  padding: 14px 10px;
  border-bottom: 1px solid var(--color-line-strong);
  vertical-align: middle;
}

tbody tr {
  transition: background var(--duration-fast);
}

tbody tr:hover {
  background: color-mix(in srgb, var(--color-surface-2) 65%, transparent);
}

tbody tr.is-draggable {
  cursor: grab;
}

tbody tr.is-dragging {
  opacity: 0.45;
  cursor: grabbing;
}

tbody tr.is-drag-over {
  background: color-mix(in srgb, var(--color-accent-lime) 35%, transparent);
  box-shadow: inset 0 2px 0 var(--color-ink);
}

.center {
  text-align: center;
}

.right {
  text-align: right;
}
</style>
