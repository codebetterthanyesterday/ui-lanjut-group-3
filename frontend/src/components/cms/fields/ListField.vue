<script setup>
// Daftar objek memakai RepeaterField milik CMS anggota. Setiap item dibangun dari skema
// `field.fields` lewat CmsField yang sama, jadi isian di dalam daftar mendapat label,
// penghitung, dan galat 422 per item ("services.items.1.title").
import RepeaterField from '@/components/RepeaterField.vue'
import CmsField from '../CmsField.vue'

const props = defineProps({
  field: { type: Object, required: true },
  id: { type: String, required: true },
  path: { type: String, required: true },
  errors: { type: Object, default: () => ({}) },
})
const model = defineModel({ type: Array, default: () => [] })

const EMPTY = { tags: () => [], members: () => [], number: () => null }

function createItem() {
  return Object.fromEntries(
    Object.entries(props.field.fields).map(([name, sub]) => [
      name,
      sub.type === 'select' ? sub.options[0].value : sub.type in EMPTY ? EMPTY[sub.type]() : '',
    ]),
  )
}

const itemTitle = (item, index) => item.title || item.year || `${props.field.label} ${index + 1}`
</script>

<template>
  <div :id="id" class="list-field">
    <RepeaterField
      v-model="model"
      :create-item="createItem"
      :max-items="field.max"
      :item-title="itemTitle"
      :add-label="`Tambah ${field.label.toLowerCase()}`"
    >
      <template #default="{ item, index, update }">
        <div class="item-fields">
          <CmsField
            v-for="(sub, name) in field.fields"
            :key="name"
            :field="sub"
            :model-value="item[name]"
            :path="`${path}.${index}.${name}`"
            :errors="errors"
            @update:model-value="update({ [name]: $event })"
          />
        </div>
      </template>
    </RepeaterField>
  </div>
</template>

<style scoped>
.item-fields {
  display: grid;
  gap: var(--space-3);
}
</style>
