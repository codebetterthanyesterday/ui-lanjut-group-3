<script setup>
// Pilih anggota (mis. pengampu layanan). Nilainya daftar slug, urut sesuai urutan dipilih.
import { computed, onMounted } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import MemberAvatar from '@/components/MemberAvatar.vue'
import { useMembers } from '@/composables/useMembers'

const props = defineProps({
  field: { type: Object, required: true },
  id: { type: String, required: true },
  describedBy: { type: String, default: undefined },
})
const model = defineModel({ type: Array, default: () => [] })

const { members, loading, loaded, error, fetchMembers } = useMembers()
onMounted(() => {
  if (!loaded.value && !loading.value) fetchMembers()
})

const selected = computed(() => new Set(model.value))
// Slug yang tersimpan tapi anggotanya sudah dihapus tetap terlihat, supaya bisa dilepas.
const missing = computed(() =>
  model.value.filter((slug) => !members.value.some((member) => member.slug === slug)),
)
const full = computed(() => model.value.length >= props.field.max)

function toggle(slug) {
  if (selected.value.has(slug)) model.value = model.value.filter((item) => item !== slug)
  else if (!full.value) model.value = [...model.value, slug]
}
</script>

<template>
  <div :id="id" class="members-field" role="group" :aria-describedby="describedBy">
    <p v-if="loading && !members.length" class="muted">Memuat anggota...</p>
    <p v-else-if="error && !members.length" class="muted" role="alert">
      Daftar anggota gagal dimuat.
      <button type="button" class="text-button" @click="fetchMembers()">Coba lagi</button>
    </p>
    <BaseButton
      v-for="member in members"
      :key="member.slug"
      class="pick"
      :class="{ on: selected.has(member.slug) }"
      :aria-pressed="selected.has(member.slug)"
      :disabled="full && !selected.has(member.slug)"
      :disabled-reason="`Maksimal ${field.max} anggota. Lepas salah satu dulu.`"
      @click="toggle(member.slug)"
    >
      <MemberAvatar :member="member" round />
      {{ member.name }}
    </BaseButton>
    <button
      v-for="slug in missing"
      :key="slug"
      type="button"
      class="pick on gone"
      aria-pressed="true"
      :title="`Anggota ${slug} tidak ditemukan`"
      @click="toggle(slug)"
    >
      {{ slug }} (tidak ada)
    </button>
  </div>
</template>

<style scoped>
.members-field {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.pick {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 14px 5px 5px;
  border-radius: var(--radius-pill);
  border: 1.5px solid var(--color-line-strong);
  background: var(--color-surface);
  font-weight: var(--weight-semibold);
  font-size: var(--text-sm);
  cursor: pointer;
}

.pick :deep(.av) {
  width: 30px;
  height: 30px;
}

.pick.on {
  border-color: var(--color-ink);
  background: var(--palette-lime);
  color: var(--palette-dark);
}

.pick.gone {
  padding-left: 14px;
  background: transparent;
  color: var(--color-danger);
  border-color: var(--color-danger);
}

.pick[aria-disabled='true'] {
  background: var(--disabled-bg);
  color: var(--disabled-ink);
}

.muted {
  color: var(--color-muted);
  font-size: var(--text-sm);
}
</style>
