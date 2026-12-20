<script setup>
import { ref } from 'vue'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'

/**
 * Editor daftar skill berbentuk chip dengan tingkat penguasaan (0-100) atau tag teks biasa.
 */
const props = defineProps({
  modelValue: { type: Array, default: () => [] },
  editable: { type: Boolean, default: false },
  withLevel: { type: Boolean, default: true },
  placeholder: { type: String, default: 'Contoh: Vue.js' },
  maxItems: { type: Number, default: 20 },
  errors: { type: Object, default: () => ({}) },
  errorPrefix: { type: String, default: 'skills' },
})

const emit = defineEmits(['update:modelValue'])

const draftName = ref('')
const draftLevel = ref(80)
const localNotice = ref('')

function clampLevel(val) {
  const num = Number(val)
  if (!Number.isFinite(num)) return 80
  return Math.max(0, Math.min(100, Math.round(num)))
}

function itemName(item) {
  return typeof item === 'string' ? item : String(item?.name ?? '')
}

function addChip() {
  localNotice.value = ''
  const name = draftName.value.trim()
  if (!name) return

  if (props.modelValue.length >= props.maxItems) {
    localNotice.value = `Maksimal ${props.maxItems} item.`
    return
  }

  const duplicate = props.modelValue.some(
    (item) => itemName(item).toLowerCase() === name.toLowerCase(),
  )
  if (duplicate) {
    localNotice.value = `“${name}” sudah ada di daftar.`
    return
  }

  const entry = props.withLevel ? { name, level: clampLevel(draftLevel.value) } : name
  emit('update:modelValue', [...props.modelValue, entry])
  draftName.value = ''
  draftLevel.value = 80
}

function move(index, delta) {
  const next = [...props.modelValue]
  const [entry] = next.splice(index, 1)
  next.splice(index + delta, 0, entry)
  emit('update:modelValue', next)
}
function rename(index, event) {
  const name = event.target.value.trim()
  localNotice.value = ''
  if (
    !name ||
    props.modelValue.some(
      (item, i) => i !== index && itemName(item).toLowerCase() === name.toLowerCase(),
    )
  ) {
    localNotice.value = 'Nama skill harus diisi dan tidak boleh duplikat.'
    event.target.value = itemName(props.modelValue[index])
    return
  }
  const next = [...props.modelValue]
  next[index] = { ...next[index], name }
  emit('update:modelValue', next)
}
function removeChip(index) {
  localNotice.value = ''
  const next = [...props.modelValue]
  next.splice(index, 1)
  emit('update:modelValue', next)
}

function updateLevel(index, rawValue) {
  const next = props.modelValue.map((item, i) =>
    i === index ? { name: itemName(item), level: clampLevel(rawValue) } : item,
  )
  emit('update:modelValue', next)
}

function errorFor(index) {
  return (
    props.errors[`${props.errorPrefix}.${index}.name`] ||
    props.errors[`${props.errorPrefix}.${index}.level`] ||
    ''
  )
}
</script>

<template>
  <div class="chip-input">
    <div v-if="modelValue.length" class="chip-list">
      <div
        v-for="(item, index) in modelValue"
        :key="`${itemName(item)}-${index}`"
        class="chip-item"
      >
        <template v-if="editable">
          <button
            type="button"
            class="rm"
            :disabled="index === 0"
            :aria-label="'Naikkan ' + itemName(item)"
            @click="move(index, -1)"
          >
            ↑
          </button>
          <button
            type="button"
            class="rm"
            :disabled="index === modelValue.length - 1"
            :aria-label="'Turunkan ' + itemName(item)"
            @click="move(index, 1)"
          >
            ↓
          </button>
          <input
            class="skill-name"
            maxlength="50"
            :aria-label="'Nama skill ' + (index + 1)"
            :value="itemName(item)"
            @change="rename(index, $event)"
            @keydown.enter.prevent="$event.target.blur()"
          />
        </template>
        <span v-else class="chip-name">{{ itemName(item) }}</span>
        <label v-if="withLevel" class="level-wrap">
          <span class="sr-only">Level {{ itemName(item) }}</span>
          <input
            type="number"
            min="0"
            max="100"
            class="level-inp"
            :value="item.level ?? 80"
            :aria-label="`Level ${itemName(item)}`"
            @input="updateLevel(index, $event.target.value)"
          />
          <span class="pct">%</span>
        </label>
        <button
          type="button"
          class="rm"
          :aria-label="`Hapus ${itemName(item)}`"
          @click="removeChip(index)"
        >
          <AppIcon name="x" :size="14" />
        </button>
        <span v-if="errorFor(index)" class="chip-err">{{ errorFor(index) }}</span>
      </div>
    </div>

    <div class="add-row">
      <input
        v-model="draftName"
        type="text"
        class="inp name-inp"
        :placeholder="placeholder"
        maxlength="50"
        aria-label="Nama skill baru"
        @keydown.enter.prevent="addChip"
      />
      <label v-if="withLevel" class="add-level">
        <span class="sr-only">Level skill baru</span>
        <input
          v-model.number="draftLevel"
          type="number"
          min="0"
          max="100"
          class="inp lvl-inp"
          aria-label="Level skill baru"
          @keydown.enter.prevent="addChip"
        />
        <span>/100</span>
      </label>
      <AppButton variant="soft" size="sm" icon="plus" @click="addChip">Tambah</AppButton>
    </div>

    <p v-if="localNotice" class="notice" role="status">{{ localNotice }}</p>
  </div>
</template>

<style scoped>
.chip-input {
  display: grid;
  gap: var(--space-3);
}

.skill-name {
  min-width: 0;
  width: 7rem;
  background: transparent;
  border: none;
  color: inherit;
  font: inherit;
}
.chip-item:has(.skill-name) {
  max-width: 100%;
}
.chip-item .rm {
  flex-shrink: 0;
}
.rm:disabled {
  opacity: 0.4;
}
.chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.chip-item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px 6px 14px;
  border-radius: var(--radius-pill);
  border: 1.5px solid var(--color-line-strong);
  background: var(--color-surface);
  font-size: var(--text-sm);
  font-weight: 700;
}

.level-wrap {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px 8px;
  border-radius: var(--radius-pill);
  background: var(--color-surface-2);
}

.level-inp {
  width: 44px;
  border: 0;
  background: transparent;
  text-align: right;
  font-weight: 700;
  font-size: var(--text-xs);
  outline: none;
}

.pct {
  font-size: 11px;
  color: var(--color-muted);
}

.rm {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 0;
  background: transparent;
  color: var(--color-muted);
  display: grid;
  place-items: center;
  cursor: pointer;
}

.rm:hover {
  background: var(--color-danger-bg);
  color: var(--color-danger);
}

.chip-err {
  color: var(--color-danger);
  font-size: 12px;
}

.add-row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  align-items: center;
}

.name-inp {
  flex: 1 1 200px;
  min-height: 44px !important;
}

.add-level {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--text-xs);
  font-weight: 700;
  color: var(--color-muted);
}

.lvl-inp {
  width: 78px !important;
  min-height: 44px !important;
  text-align: center;
}

.notice {
  font-size: var(--text-xs);
  font-weight: 700;
  color: var(--color-muted);
}
</style>
