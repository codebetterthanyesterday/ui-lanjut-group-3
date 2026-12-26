<script setup>
import { computed } from 'vue'
import AppButton from '@/components/AppButton.vue'
import BaseButton from '@/components/BaseButton.vue'
import FormField from '@/components/FormField.vue'
import MemberAvatar from '@/components/MemberAvatar.vue'

const props = defineProps({
  modelValue: { type: Object, required: true },
  availableMembers: { type: Array, default: () => [] },
  errorFor: { type: Function, required: true },
})

const emit = defineEmits(['update:modelValue'])

function isSelected(memberId) {
  return props.modelValue.members.some((m) => m.id === memberId)
}

function updateMembers(nextMembers) {
  emit('update:modelValue', { ...props.modelValue, members: nextMembers })
}

const isLead = (id) => props.modelValue.lead_member_id === id

/** Ketua yang tidak ada di daftar anggota tetap harus terbaca di pilihan. */
const leadOptions = computed(() => {
  const list = new Map()
  for (const { id, name } of [...props.availableMembers, ...props.modelValue.members])
    list.set(id, name)
  return [...list].map(([id, name]) => ({ id, name }))
})

/** Ketua selalu bagian dari tim, jadi yang belum ada langsung ditambahkan. */
function setLead(id) {
  const member = props.availableMembers.find((m) => m.id === id)
  const members =
    member && !isSelected(id)
      ? [...props.modelValue.members, entryOf(member)]
      : props.modelValue.members
  emit('update:modelValue', { ...props.modelValue, lead_member_id: id, members })
}

const entryOf = ({ id, slug, name, role, tone }) => ({
  id,
  slug,
  name,
  role,
  tone,
  contribution: '',
})

function toggleMember(member) {
  const exists = isSelected(member.id)
  if (exists) {
    updateMembers(props.modelValue.members.filter((m) => m.id !== member.id))
  } else {
    updateMembers([...props.modelValue.members, entryOf(member)])
  }
}

function updateContribution(id, contribution) {
  updateMembers(props.modelValue.members.map((m) => (m.id === id ? { ...m, contribution } : m)))
}

function removeMember(id) {
  updateMembers(props.modelValue.members.filter((m) => m.id !== id))
}
</script>

<template>
  <div class="tab-grid">
    <p v-if="errorFor('members')" class="err" role="alert">{{ errorFor('members') }}</p>

    <FormField
      v-slot="{ id, invalid, describedBy }"
      label="Ketua proyek"
      hint="Mengelola isi dan tim"
      :error="errorFor('lead_member_id')"
    >
      <select
        :id="id"
        :value="modelValue.lead_member_id ?? ''"
        class="inp"
        :aria-invalid="invalid"
        :aria-describedby="describedBy"
        @change="setLead($event.target.value ? Number($event.target.value) : null)"
      >
        <option value="">Tanpa ketua, dikelola admin</option>
        <option v-for="option in leadOptions" :key="option.id" :value="option.id">
          {{ option.name }}
        </option>
      </select>
    </FormField>

    <div class="picker">
      <p class="section-label">Pilih anggota tim yang terlibat</p>
      <div class="member-chips">
        <BaseButton
          v-for="member in availableMembers"
          :key="member.id"
          class="member-chip"
          :class="{ selected: isSelected(member.id) }"
          :aria-pressed="isSelected(member.id)"
          :disabled="isLead(member.id)"
          disabled-reason="Ketua selalu bagian dari tim. Ganti ketuanya dulu untuk melepas."
          @click="toggleMember(member)"
        >
          <MemberAvatar :member="member" round />
          <span>{{ member.name }}</span>
        </BaseButton>
      </div>
      <p class="hint">
        Anggota baru yang punya akun perlu menerima undangan sebelum namanya tampil di situs.
      </p>
    </div>

    <div v-if="modelValue.members.length" class="selected-list">
      <p class="section-label">Kontribusi per anggota</p>
      <div v-for="entry in modelValue.members" :key="entry.id" class="member-row">
        <div class="member-meta">
          <strong>{{ entry.name }}</strong>
          <small>{{ isLead(entry.id) ? 'Ketua' : entry.role }}</small>
          <small v-if="entry.status === 'invited'">Menunggu jawaban</small>
        </div>
        <input
          :value="entry.contribution"
          class="inp"
          type="text"
          placeholder="Peran, mis. Frontend & API"
          @input="updateContribution(entry.id, $event.target.value)"
        />
        <AppButton
          v-if="!isLead(entry.id)"
          type="button"
          size="sm"
          variant="ghost"
          @click="removeMember(entry.id)"
        >
          Hapus
        </AppButton>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tab-grid {
  display: grid;
  gap: 18px;
  min-width: 0;
}

.section-label {
  margin: 0 0 var(--space-2);
  font-weight: var(--weight-bold);
  font-size: var(--text-sm);
}

.member-chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.member-chip {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  height: 44px;
  padding: 0 16px 0 6px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--color-line-strong);
  background: none;
  color: var(--color-ink);
  font-weight: var(--weight-semibold);
  cursor: pointer;
}

.member-chip.selected {
  border-color: var(--color-ink);
  box-shadow: inset 0 0 0 1px var(--color-ink);
}

.member-chip:disabled {
  cursor: default;
}

.member-chip > :first-child {
  flex: none;
  width: 32px;
  height: 32px;
}

.hint {
  margin-top: var(--space-2);
  color: var(--color-muted);
  font-size: var(--text-sm);
}

.selected-list {
  display: grid;
  gap: var(--space-3);
}

.member-row {
  display: grid;
  grid-template-columns: 160px 1fr auto;
  align-items: center;
  gap: var(--space-3);
}

.member-meta {
  display: grid;
}

.member-row + .member-row {
  padding-top: var(--space-3);
  border-top: 1px solid var(--color-line);
}

.member-meta small {
  color: var(--color-muted);
}

.inp {
  width: 100%;
  min-height: 44px;
  padding: 10px 14px;
  border-radius: var(--radius-lg);
  border: 1.5px solid var(--color-line-strong);
  background: var(--color-surface);
  color: var(--color-ink);
}

.err {
  color: var(--color-danger);
  font-weight: 700;
}

@media (max-width: 900px) {
  .member-row {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .member-row .inp {
    grid-row: 2;
    grid-column: 1 / -1;
  }
}
</style>
