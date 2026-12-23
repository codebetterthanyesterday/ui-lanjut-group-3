<script setup>
import FormField from '@/components/FormField.vue'

const props = defineProps({
  modelValue: { type: Object, required: true },
  categories: { type: Array, default: () => [] },
  errorFor: { type: Function, required: true },
  /** Panel anggota: slug, status, dan unggulan hanya diatur admin. */
  personal: { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue'])

function patch(key, value) {
  emit('update:modelValue', { ...props.modelValue, [key]: value })
}
</script>

<template>
  <div class="tab-grid">
    <FormField
      v-slot="{ id, invalid, describedBy }"
      label="Judul proyek"
      required
      :error="errorFor('title')"
    >
      <input
        :id="id"
        :value="modelValue.title"
        class="inp"
        type="text"
        placeholder="Contoh: Sistem Informasi Portofolio"
        :aria-invalid="invalid"
        :aria-describedby="describedBy"
        @input="patch('title', $event.target.value)"
      />
    </FormField>

    <FormField
      v-if="!personal"
      v-slot="{ id, invalid, describedBy }"
      label="Slug URL"
      optional
      hint="Kosongkan untuk dibuat otomatis dari judul"
      :error="errorFor('slug')"
    >
      <input
        :id="id"
        :value="modelValue.slug"
        class="inp"
        type="text"
        placeholder="sistem-informasi-portofolio"
        :aria-invalid="invalid"
        :aria-describedby="describedBy"
        @input="patch('slug', $event.target.value)"
      />
    </FormField>

    <FormField
      v-slot="{ id, invalid, describedBy }"
      label="Ringkasan singkat"
      :error="errorFor('summary')"
    >
      <textarea
        :id="id"
        :value="modelValue.summary"
        class="inp"
        rows="3"
        placeholder="Ringkasan 1-2 kalimat untuk kartu karya"
        :aria-invalid="invalid"
        :aria-describedby="describedBy"
        @input="patch('summary', $event.target.value)"
      />
    </FormField>

    <div class="row-2">
      <FormField
        v-slot="{ id, invalid, describedBy }"
        label="Kategori"
        :optional="!personal"
        :error="errorFor('category_id')"
      >
        <select
          :id="id"
          :value="modelValue.category_id ?? ''"
          class="inp"
          :aria-invalid="invalid"
          :aria-describedby="describedBy"
          @change="patch('category_id', $event.target.value ? Number($event.target.value) : null)"
        >
          <option value="">Pilih kategori</option>
          <option v-for="cat in categories" :key="cat.id" :value="cat.id">
            {{ cat.name }}
          </option>
        </select>
      </FormField>

      <FormField
        v-slot="{ id, invalid, describedBy }"
        label="Tahun"
        :optional="!personal"
        :error="errorFor('year')"
      >
        <input
          :id="id"
          :value="modelValue.year ?? ''"
          class="inp"
          type="number"
          min="2000"
          max="2100"
          placeholder="2026"
          :aria-invalid="invalid"
          :aria-describedby="describedBy"
          @input="patch('year', $event.target.value ? Number($event.target.value) : null)"
        />
      </FormField>
    </div>

    <div class="row-2">
      <FormField
        v-slot="{ id, invalid, describedBy }"
        label="Klien"
        optional
        :error="errorFor('client')"
      >
        <input
          :id="id"
          :value="modelValue.client"
          class="inp"
          type="text"
          placeholder="Nama klien atau institusi"
          :aria-invalid="invalid"
          :aria-describedby="describedBy"
          @input="patch('client', $event.target.value)"
        />
      </FormField>

      <FormField
        v-slot="{ id, invalid, describedBy }"
        label="Warna pita (tone)"
        required
        :error="errorFor('tone')"
      >
        <select
          :id="id"
          :value="modelValue.tone"
          class="inp"
          :aria-invalid="invalid"
          :aria-describedby="describedBy"
          @change="patch('tone', $event.target.value)"
        >
          <option value="blue">Biru</option>
          <option value="sage">Sage</option>
          <option value="lime">Lime</option>
        </select>
      </FormField>
    </div>

    <div v-if="!personal" class="row-2">
      <FormField
        v-slot="{ id, invalid, describedBy }"
        label="Status publikasi"
        :error="errorFor('status')"
      >
        <select
          :id="id"
          :value="modelValue.status"
          class="inp"
          :aria-invalid="invalid"
          :aria-describedby="describedBy"
          @change="patch('status', $event.target.value)"
        >
          <option value="draft">Draf</option>
          <option value="published">Terbit</option>
          <option value="archived">Arsip</option>
        </select>
      </FormField>

      <label class="check-box">
        <input
          :checked="modelValue.is_featured"
          type="checkbox"
          @change="patch('is_featured', $event.target.checked)"
        />
        <span>Jadikan karya unggulan (Pilihan)</span>
      </label>
    </div>
  </div>
</template>

<style scoped>
.tab-grid {
  display: grid;
  gap: 18px;
  min-width: 0;
}

.row-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-4);
}

.check-box {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-weight: var(--weight-semibold);
  cursor: pointer;
  align-self: end;
  min-height: 52px;
}

@media (max-width: 900px) {
  .row-2 {
    grid-template-columns: 1fr;
  }
}
</style>
