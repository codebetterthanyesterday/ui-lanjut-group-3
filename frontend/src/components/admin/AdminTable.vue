<script setup>
/**
 * Tabel admin serbaguna dengan slot sel per kolom (#cell-<key>).
 * Dipakai oleh CMS proyek (E3-07), CMS anggota (E5-06), dan kotak pesan (E6-06).
 */
const props = defineProps({
  columns: { type: Array, required: true },
  rows: { type: Array, required: true },
  rowKey: { type: [String, Function], default: 'id' },
  caption: { type: String, default: '' },
  rowClass: { type: Function, default: null },
})

function keyFor(row, index) {
  if (typeof props.rowKey === 'function') return props.rowKey(row, index)
  return row?.[props.rowKey] ?? index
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
          :class="rowClass ? rowClass(row, index) : undefined"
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

.center {
  text-align: center;
}

.right {
  text-align: right;
}
</style>
