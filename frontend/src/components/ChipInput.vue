<script setup>
import { computed, ref } from 'vue'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import BaseButton from '@/components/BaseButton.vue'

/**
 * Editor daftar skill berbentuk chip dengan tingkat penguasaan (0-100) atau tag teks biasa.
 */
const props = defineProps({
  modelValue: { type: Array, default: () => [] },
  editable: { type: Boolean, default: false },
  withLevel: { type: Boolean, default: true },
  placeholder: { type: String, default: 'Contoh: Vue.js' },
  maxItems: { type: Number, default: 20 },
  maxLength: { type: Number, default: 50 },
  addLabel: { type: String, default: 'Nama skill baru' },
  errors: { type: Object, default: () => ({}) },
  errorPrefix: { type: String, default: 'skills' },
})

const emit = defineEmits(['update:modelValue'])

// Skill baru mulai dari 80; tingkatnya langsung bisa digeser di barisnya.
const DEFAULT_LEVEL = 80
const draftName = ref('')
const fullReason = computed(() =>
  props.modelValue.length >= props.maxItems
    ? `Maksimal ${props.maxItems} item. Hapus satu untuk menambah.`
    : '',
)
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
  if (fullReason.value) {
    localNotice.value = fullReason.value
    return
  }
  if (!name) {
    localNotice.value = 'Ketik namanya dulu, lalu tekan Tambah.'
    return
  }

  const duplicate = props.modelValue.some(
    (item) => itemName(item).toLowerCase() === name.toLowerCase(),
  )
  if (duplicate) {
    localNotice.value = `“${name}” sudah ada di daftar.`
    return
  }

  const entry = props.withLevel ? { name, level: DEFAULT_LEVEL } : name
  emit('update:modelValue', [...props.modelValue, entry])
  draftName.value = ''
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
    <ul v-if="modelValue.length" :class="withLevel ? 'skill-list' : 'chip-list'">
      <li
        v-for="(item, index) in modelValue"
        :key="`${itemName(item)}-${index}`"
        :class="withLevel ? 'skill-item' : 'chip-item'"
      >
        <input
          v-if="editable"
          class="skill-name"
          maxlength="50"
          :aria-label="'Nama skill ' + (index + 1)"
          :value="itemName(item)"
          @change="rename(index, $event)"
          @keydown.enter.prevent="$event.target.blur()"
        />
        <span v-else class="chip-name">{{ itemName(item) }}</span>
        <span v-if="withLevel" class="level-wrap">
          <input
            type="range"
            min="0"
            max="100"
            step="5"
            class="level-inp"
            :value="item.level ?? 80"
            :aria-label="`Level ${itemName(item)}`"
            @input="updateLevel(index, $event.target.value)"
          />
          <output>{{ item.level ?? 80 }}</output>
        </span>
        <span class="item-acts">
          <template v-if="editable">
            <BaseButton
              class="rm"
              disabled-reason="Sudah di urutan paling atas."
              :disabled="index === 0"
              :aria-label="'Naikkan ' + itemName(item)"
              @click="move(index, -1)"
            >
              <AppIcon name="chevU" :size="16" />
            </BaseButton>
            <BaseButton
              class="rm"
              disabled-reason="Sudah di urutan paling bawah."
              :disabled="index === modelValue.length - 1"
              :aria-label="'Turunkan ' + itemName(item)"
              @click="move(index, 1)"
            >
              <AppIcon name="chevD" :size="16" />
            </BaseButton>
          </template>
          <button
            type="button"
            class="rm"
            :aria-label="`Hapus ${itemName(item)}`"
            @click="removeChip(index)"
          >
            <AppIcon name="x" :size="14" />
          </button>
        </span>
        <span v-if="errorFor(index)" class="chip-err">{{ errorFor(index) }}</span>
      </li>
    </ul>

    <div class="add-row">
      <input
        v-model="draftName"
        type="text"
        class="inp name-inp"
        :placeholder="placeholder"
        :maxlength="maxLength"
        :aria-label="addLabel"
        @keydown.enter.prevent="addChip"
      />
      <AppButton
        variant="soft"
        size="sm"
        icon="plus"
        :disabled="Boolean(fullReason)"
        :disabled-reason="fullReason"
        @click="addChip"
        >Tambah</AppButton
      >
    </div>

    <p v-if="localNotice" class="add-note" role="status">{{ localNotice }}</p>
  </div>
</template>

<style scoped>
.chip-input {
  display: grid;
  gap: var(--space-3);
  min-width: 0;
}

ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

.chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.chip-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  min-height: 36px;
  padding: 0 4px 0 14px;
  border-radius: var(--radius-xl);
  background: var(--color-surface-2);
  font-weight: var(--weight-semibold);
}

.skill-item {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr) auto;
  align-items: center;
  gap: 0 14px;
  min-height: 48px;
}

.skill-item + .skill-item {
  border-top: 1px solid var(--color-line);
}

.skill-item .chip-name,
.skill-name {
  font-weight: var(--weight-semibold);
}

.skill-name {
  width: 100%;
  min-width: 0;
  height: 40px;
  padding: 0;
  border: 0;
  background: none;
}

.level-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
}

.level-inp {
  flex: 1;
  min-width: 0;
  accent-color: var(--color-ink);
}

output {
  width: 28px;
  color: var(--color-muted);
  font-size: var(--text-sm);
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.item-acts {
  display: flex;
}

.rm {
  display: grid;
  flex: none;
  place-items: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: none;
  color: var(--color-muted);
  cursor: pointer;
}

.chip-item .rm {
  width: 28px;
  height: 28px;
}

.rm:hover {
  color: var(--color-ink);
}

.rm:is(:disabled, [aria-disabled='true']) {
  color: var(--disabled-icon);
}

.chip-err {
  grid-column: 1 / -1;
  color: var(--color-danger);
  font-size: var(--text-xs);
}

.add-row {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.name-inp {
  flex: 1;
}

.add-note {
  color: var(--color-muted);
  font-size: var(--text-sm);
}

@media (pointer: coarse) {
  .rm,
  .chip-item .rm {
    width: 40px;
    height: 40px;
  }

  .chip-item {
    min-height: 40px;
    padding-right: 0;
  }
}

@media (max-width: 600px) {
  .skill-item {
    grid-template-columns: minmax(0, 1fr) auto;
    padding-block: 6px;
  }

  .skill-item .level-wrap {
    grid-row: 2;
    grid-column: 1 / -1;
  }
}
</style>
