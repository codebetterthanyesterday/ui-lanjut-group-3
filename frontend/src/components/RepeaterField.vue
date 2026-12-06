<script setup>
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'

/**
 * RepeaterField serbaguna (v-model array): tambah, ubah, hapus, dan geser urutan item.
 * Dipakai oleh riwayat pengalaman anggota (E5-07) dan highlights proyek.
 */
const props = defineProps({
  modelValue: { type: Array, default: () => [] },
  createItem: { type: Function, default: () => ({}) },
  addLabel: { type: String, default: 'Tambah item' },
  emptyText: { type: String, default: 'Belum ada item ditambahkan.' },
  maxItems: { type: Number, default: 20 },
  itemTitle: { type: Function, default: null },
})

const emit = defineEmits(['update:modelValue'])

function add() {
  if (props.modelValue.length >= props.maxItems) return
  emit('update:modelValue', [...props.modelValue, props.createItem()])
}

function remove(index) {
  const next = [...props.modelValue]
  next.splice(index, 1)
  emit('update:modelValue', next)
}

function move(index, delta) {
  const target = index + delta
  if (target < 0 || target >= props.modelValue.length) return
  const next = [...props.modelValue]
  const [moved] = next.splice(index, 1)
  next.splice(target, 0, moved)
  emit('update:modelValue', next)
}

function updateItem(index, patch) {
  const next = props.modelValue.map((item, i) =>
    i === index && typeof item === 'object' && item !== null ? { ...item, ...patch } : item,
  )
  emit('update:modelValue', next)
}

function headingFor(item, index) {
  if (props.itemTitle) return props.itemTitle(item, index)
  return `Item #${index + 1}`
}
</script>

<template>
  <div class="repeater">
    <p v-if="!modelValue.length" class="empty">{{ emptyText }}</p>

    <div v-else class="rep-list">
      <div v-for="(item, index) in modelValue" :key="item._key ?? item.id ?? index" class="rep-row">
        <div class="rep-head">
          <span class="rep-no">{{ String(index + 1).padStart(2, '0') }}</span>
          <b class="rep-title">{{ headingFor(item, index) }}</b>

          <div class="rep-acts">
            <button
              type="button"
              class="iconbtn"
              :disabled="index === 0"
              aria-label="Naikkan urutan"
              title="Naikkan urutan"
              @click="move(index, -1)"
            >
              <AppIcon name="chevU" :size="18" />
            </button>
            <button
              type="button"
              class="iconbtn"
              :disabled="index === modelValue.length - 1"
              aria-label="Turunkan urutan"
              title="Turunkan urutan"
              @click="move(index, 1)"
            >
              <AppIcon name="chevD" :size="18" />
            </button>
            <button
              type="button"
              class="iconbtn danger-btn"
              aria-label="Hapus baris"
              title="Hapus"
              @click="remove(index)"
            >
              <AppIcon name="trash" :size="17" />
            </button>
          </div>
        </div>

        <div class="rep-body">
          <slot :item="item" :index="index" :update="(patch) => updateItem(index, patch)" />
        </div>
      </div>
    </div>

    <div class="rep-foot">
      <AppButton
        variant="soft"
        size="sm"
        icon="plus"
        :disabled="modelValue.length >= maxItems"
        @click="add"
      >
        {{ addLabel }}
      </AppButton>
      <span v-if="modelValue.length" class="rep-count">
        {{ modelValue.length }} / {{ maxItems }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.repeater {
  display: grid;
  gap: var(--space-3);
}

.empty {
  padding: var(--space-4);
  border: 1.5px dashed var(--color-line-strong);
  border-radius: var(--radius-lg);
  color: var(--color-muted);
  font-weight: var(--weight-semibold);
  font-size: var(--text-sm);
}

.rep-list {
  display: grid;
  gap: var(--space-3);
}

.rep-row {
  border: 1.5px solid var(--color-line-strong);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
  padding: var(--space-4);
  display: grid;
  gap: var(--space-3);
}

.rep-head {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding-bottom: var(--space-2);
  border-bottom: 1px solid var(--color-line);
}

.rep-no {
  font-weight: var(--weight-bold);
  font-size: var(--text-xs);
  color: var(--color-muted);
  font-variant-numeric: tabular-nums;
}

.rep-title {
  flex: 1;
  min-width: 0;
  font-weight: 700;
  font-size: var(--text-base);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rep-acts {
  display: flex;
  align-items: center;
  gap: 2px;
}

.rep-acts .iconbtn {
  width: 34px;
  height: 34px;
}

.rep-acts .iconbtn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.rep-acts .danger-btn:hover {
  color: var(--color-danger);
}

.rep-body {
  display: grid;
  gap: var(--space-3);
}

.rep-foot {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.rep-count {
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
  color: var(--color-muted);
  font-variant-numeric: tabular-nums;
}
</style>
