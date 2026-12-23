<script setup>
import { ref } from 'vue'

/**
 * Tabel admin serbaguna dengan slot sel per kolom (#cell-<key>) dan dukungan drag-and-drop baris.
 * Kolom pertama melebar; di HP baris disusun ulang: kolom pertama, lalu kolom bertanda
 * `mobile: true` di bawahnya, dan kolom terakhir (aksi) di kanan. Kolom lain disembunyikan.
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
    <table class="admin-table" role="table">
      <caption v-if="caption" class="sr-only">
        {{
          caption
        }}
      </caption>
      <thead class="sr-only">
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
          role="row"
          @dragend="onDragEnd"
        >
          <td
            v-for="col in columns"
            :key="col.key"
            role="cell"
            :class="{
              right: col.align === 'right',
              center: col.align === 'center',
              mobile: col.mobile,
            }"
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
  position: relative;
  width: 100%;
}

.admin-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
}

td {
  height: 68px;
  padding: 10px 8px;
  vertical-align: middle;
}

td:first-child {
  padding-left: 22px;
}

td:last-child {
  width: 1%;
  padding-right: 14px;
  white-space: nowrap;
}

tbody tr {
  transition: background var(--duration-fast);
}

tbody tr + tr {
  border-top: 1px solid var(--color-line);
}

tbody tr:hover {
  background: var(--panel-hover);
}

tbody tr:last-child td:first-child {
  border-bottom-left-radius: 19px;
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

/* Tablet: judul panjang dipotong elipsis, bukan mendorong tombol aksi keluar kartu. */
@media (max-width: 1120px) {
  td {
    white-space: nowrap;
  }

  td:first-child {
    width: 100%;
    max-width: 0;
  }
}

@media (max-width: 860px) {
  .admin-table,
  tbody {
    display: block;
  }

  tbody tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    padding: 12px 8px 12px 16px;
  }

  /* Latar sorot baris terakhir mengikuti sudut kartu. */
  tbody tr:last-child {
    border-radius: 0 0 19px 19px;
  }

  td,
  td:first-child,
  td:last-child {
    max-width: none;
    display: none;
    height: auto;
    padding: 0;
  }

  td:first-child,
  td.mobile {
    display: block;
    grid-column: 1;
    min-width: 0;
  }

  td:last-child {
    display: block;
    grid-row: 1 / span 2;
    grid-column: 2;
    width: auto;
  }
}
</style>
