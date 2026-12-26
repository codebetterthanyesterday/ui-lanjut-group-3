<script setup>
import { ref } from 'vue'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import BaseButton from '@/components/BaseButton.vue'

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
  /** Baris bisa dibuka-tutup; yang baru ditambahkan langsung terbuka. */
  collapsible: { type: Boolean, default: false },
  itemNote: { type: Function, default: null },
  itemInvalid: { type: Function, default: null },
})

const emit = defineEmits(['update:modelValue'])

const keyOf = (item, index) => item._key ?? item.id ?? index
const opened = ref(new Set())

function isOpen(item, index) {
  return (
    !props.collapsible ||
    opened.value.has(keyOf(item, index)) ||
    Boolean(props.itemInvalid?.(item, index))
  )
}

function toggle(item, index) {
  const key = keyOf(item, index)
  if (!opened.value.delete(key)) opened.value.add(key)
}

function add() {
  if (props.modelValue.length >= props.maxItems) return
  const item = props.createItem()
  opened.value.add(keyOf(item, props.modelValue.length))
  emit('update:modelValue', [...props.modelValue, item])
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
      <div v-for="(item, index) in modelValue" :key="keyOf(item, index)" class="rep-row">
        <div class="rep-head">
          <button
            v-if="collapsible"
            type="button"
            class="rep-toggle"
            :aria-expanded="isOpen(item, index)"
            @click="toggle(item, index)"
          >
            <AppIcon name="chevD" :size="16" class="chev" />
            <span class="rep-text">
              <b class="rep-title">{{ headingFor(item, index) }}</b>
              <small v-if="itemNote?.(item, index)">{{ itemNote(item, index) }}</small>
            </span>
          </button>
          <b v-else class="rep-title">{{ headingFor(item, index) }}</b>

          <div class="rep-acts">
            <BaseButton
              class="iconbtn"
              disabled-reason="Sudah di urutan paling atas."
              :disabled="index === 0"
              aria-label="Naikkan urutan"
              @click="move(index, -1)"
            >
              <AppIcon name="chevU" :size="18" />
            </BaseButton>
            <BaseButton
              class="iconbtn"
              disabled-reason="Sudah di urutan paling bawah."
              :disabled="index === modelValue.length - 1"
              aria-label="Turunkan urutan"
              @click="move(index, 1)"
            >
              <AppIcon name="chevD" :size="18" />
            </BaseButton>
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

        <div v-show="isOpen(item, index)" class="rep-body">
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
        :disabled-reason="`Maksimal ${maxItems} item. Hapus satu untuk menambah.`"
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
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-3);
  min-width: 0;
}

.empty {
  color: var(--color-muted);
}

.rep-list {
  border: 1px solid var(--color-line);
  border-radius: var(--radius-lg);
}

.rep-row + .rep-row {
  border-top: 1px solid var(--color-line);
}

.rep-head {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-height: 54px;
  padding: 6px 8px 6px 16px;
}

.rep-toggle {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 12px;
  min-width: 0;
  min-height: 44px;
  padding: 0;
  border: 0;
  background: none;
  text-align: left;
  cursor: pointer;
}

.chev {
  flex: none;
  color: var(--color-muted);
  rotate: -90deg;
  transition: rotate var(--duration-base) var(--ease-out);
}

[aria-expanded='true'] > .chev {
  rotate: none;
}

.rep-text {
  min-width: 0;
  line-height: 1.35;
}

.rep-text small {
  display: block;
  overflow: hidden;
  color: var(--color-muted);
  font-size: var(--text-sm);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rep-title {
  display: block;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rep-acts {
  display: flex;
  flex: none;
  align-items: center;
}

.rep-acts .iconbtn {
  width: 36px;
  height: 36px;
}

.rep-acts .danger-btn:hover {
  color: var(--color-danger);
}

.rep-body {
  display: grid;
  gap: 18px;
  min-width: 0;
  padding: 6px 16px 18px;
}

.rep-foot {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.rep-count {
  color: var(--color-muted);
  font-size: var(--text-xs);
  font-variant-numeric: tabular-nums;
}

/* Urut dan hapus bersebelahan: cukup besar untuk jari, tetap menyisakan ruang judul. */
@media (pointer: coarse) {
  .rep-head {
    padding-left: 12px;
  }

  .rep-acts .iconbtn {
    width: 40px;
    height: 44px;
  }
}
</style>
