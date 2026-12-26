<script setup>
import { computed, useId } from 'vue'

/**
 * Pembungkus kolom form dengan label, petunjuk opsional, dan pesan error (Modul 3).
 * Dipakai oleh editor anggota, editor proyek, dan form lainnya.
 */
const props = defineProps({
  label: { type: String, required: true },
  forId: { type: String, default: '' },
  error: { type: String, default: '' },
  hint: { type: String, default: '' },
  optional: { type: Boolean, default: false },
  required: { type: Boolean, default: false },
  /** Isian tidak bisa diubah; jelaskan sebabnya lewat `note`. */
  disabled: { type: Boolean, default: false },
  readonly: { type: Boolean, default: false },
  /** Teks bantu di bawah isian, dibacakan bersama isiannya. */
  note: { type: String, default: '' },
  errorRole: { type: String, default: 'alert' },
})

const autoId = useId()
const inputId = computed(() => props.forId || `field-${autoId}`)
const errorId = computed(() => `${inputId.value}-error`)
const noteId = computed(() => `${inputId.value}-note`)
const hasError = computed(() => Boolean(props.error))
const describedBy = computed(
  () =>
    [hasError.value && errorId.value, props.note && noteId.value].filter(Boolean).join(' ') ||
    undefined,
)
</script>

<template>
  <div class="field" :class="{ bad: hasError }">
    <label :id="`${inputId}-label`" :for="inputId">
      <span>
        {{ label }}<span v-if="required" class="req" aria-hidden="true"> *</span>
      </span>
      <span v-if="optional" class="opt">opsional</span>
      <span v-else-if="hint" class="opt">{{ hint }}</span>
    </label>

    <slot
      :id="inputId"
      :invalid="hasError"
      :described-by="describedBy"
      :disabled="disabled"
      :readonly="readonly"
    />

    <span v-if="note" :id="noteId" class="field-note">{{ note }}</span>
    <span v-if="hasError" :id="errorId" class="err" :role="errorRole || undefined">{{ error }}</span>
  </div>
</template>

<style scoped>
.field {
  display: grid;
  gap: 7px;
}

.field label {
  font-weight: 700;
  font-size: 14.5px;
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: var(--space-2);
}

.req {
  color: var(--color-danger);
}

.opt {
  color: var(--color-muted);
  font-weight: var(--weight-semibold);
  font-size: var(--text-xs);
}

.field :deep(.inp) {
  width: 100%;
  min-height: 52px;
  padding: 12px 16px;
  border-radius: var(--radius-lg);
  border: 1.5px solid var(--color-line-strong);
  background: var(--color-surface);
  color: var(--color-ink);
  font-size: var(--text-base);
  font-weight: var(--weight-semibold);
  transition:
    border-color var(--duration-fast),
    box-shadow var(--duration-fast);
}

.field :deep(.inp:focus) {
  outline: none;
  border-color: var(--color-ink);
  box-shadow: 0 0 0 5px color-mix(in srgb, var(--color-accent-lime) 55%, transparent);
}

.field :deep(textarea.inp) {
  min-height: 120px;
  resize: vertical;
  line-height: 1.5;
}

.field :deep(select.inp) {
  cursor: pointer;
}

.field.bad :deep(.inp) {
  border-color: var(--color-danger);
  background: var(--color-danger-bg);
}

.field-note {
  color: var(--color-muted);
  font-size: var(--text-sm);
}

.err {
  color: var(--color-danger);
  font-size: 13.5px;
  font-weight: 700;
}
</style>
