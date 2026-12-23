<script setup>
import AppButton from '@/components/AppButton.vue'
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

function toggleMember(member) {
  const exists = isSelected(member.id)
  if (exists) {
    updateMembers(props.modelValue.members.filter((m) => m.id !== member.id))
  } else {
    updateMembers([
      ...props.modelValue.members,
      {
        id: member.id,
        slug: member.slug,
        name: member.name,
        role: member.role,
        tone: member.tone,
        contribution: '',
      },
    ])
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

    <div class="picker">
      <p class="section-label">Pilih anggota tim yang terlibat</p>
      <div class="member-chips">
        <button
          v-for="member in availableMembers"
          :key="member.id"
          type="button"
          class="member-chip"
          :class="{ selected: isSelected(member.id) }"
          :aria-pressed="isSelected(member.id)"
          @click="toggleMember(member)"
        >
          <MemberAvatar :member="member" round />
          <span>{{ member.name }}</span>
        </button>
      </div>
    </div>

    <div v-if="modelValue.members.length" class="selected-list">
      <p class="section-label">Kontribusi per anggota</p>
      <div v-for="entry in modelValue.members" :key="entry.id" class="member-row">
        <div class="member-meta">
          <strong>{{ entry.name }}</strong>
          <small>{{ entry.role }}</small>
        </div>
        <input
          :value="entry.contribution"
          class="inp"
          type="text"
          placeholder="Peran, mis. Frontend & API"
          @input="updateContribution(entry.id, $event.target.value)"
        />
        <AppButton type="button" size="sm" variant="ghost" @click="removeMember(entry.id)">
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

.member-chip > :first-child {
  flex: none;
  width: 32px;
  height: 32px;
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
