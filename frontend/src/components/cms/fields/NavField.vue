<script setup>
// Menu navigasi: rute tetap, pengelola hanya mengubah label, urutan, dan tampil/sembunyi.
import { computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'

const ROUTE_NAMES = {
  home: 'Beranda',
  about: 'Tentang',
  team: 'Tim',
  projects: 'Karya',
  contact: 'Kontak',
}

const props = defineProps({
  field: { type: Object, required: true },
  id: { type: String, required: true },
  describedBy: { type: String, default: undefined },
})
const model = defineModel({ type: Array, default: () => [] })

const missing = computed(() =>
  props.field.routes.filter((route) => !model.value.some((item) => item.route === route)),
)

function update(index, patch) {
  model.value = model.value.map((item, i) => (i === index ? { ...item, ...patch } : item))
}

function move(index, delta) {
  const next = [...model.value]
  const [item] = next.splice(index, 1)
  next.splice(index + delta, 0, item)
  model.value = next
}

function restore(route) {
  model.value = [...model.value, { route, label: ROUTE_NAMES[route], visible: true }]
}
</script>

<template>
  <div :id="id" class="nav-field" role="group" :aria-describedby="describedBy">
    <div
      v-for="(item, index) in model"
      :key="item.route"
      class="row"
      :class="{ off: item.visible === false }"
    >
      <span class="route">{{ ROUTE_NAMES[item.route] ?? item.route }}</span>
      <input
        :value="item.label"
        class="inp"
        maxlength="24"
        :aria-label="`Label menu ${ROUTE_NAMES[item.route] ?? item.route}`"
        @input="update(index, { label: $event.target.value })"
      />
      <label class="show">
        <input
          type="checkbox"
          :checked="item.visible !== false"
          @change="update(index, { visible: $event.target.checked })"
        />
        Tampil
      </label>
      <div class="acts">
        <button
          type="button"
          class="iconbtn"
          :disabled="index === 0"
          aria-label="Naikkan urutan"
          @click="move(index, -1)"
        >
          <AppIcon name="chevU" :size="18" />
        </button>
        <button
          type="button"
          class="iconbtn"
          :disabled="index === model.length - 1"
          aria-label="Turunkan urutan"
          @click="move(index, 1)"
        >
          <AppIcon name="chevD" :size="18" />
        </button>
      </div>
    </div>
    <p v-if="missing.length" class="missing">
      Menu yang terhapus:
      <button
        v-for="route in missing"
        :key="route"
        type="button"
        class="chip"
        @click="restore(route)"
      >
        + {{ ROUTE_NAMES[route] ?? route }}
      </button>
    </p>
  </div>
</template>

<style scoped>
.nav-field {
  display: grid;
  gap: var(--space-2);
}

.row {
  display: grid;
  grid-template-columns: 84px minmax(0, 1fr) auto auto;
  align-items: center;
  gap: var(--space-3);
}

.row.off .route,
.row.off .inp {
  opacity: 0.5;
}

.route {
  font-weight: 700;
  font-size: var(--text-sm);
}

.row .inp {
  min-height: 44px;
}

.show {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  font-weight: var(--weight-semibold);
  font-size: var(--text-sm);
}

.acts {
  display: flex;
}

.missing {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  align-items: center;
  color: var(--color-muted);
  font-size: var(--text-sm);
}

.missing .chip {
  cursor: pointer;
}

/* HP: nama rute dan aksi di baris atas, kolom label selebar layar di bawahnya. */
@media (max-width: 600px) {
  .row {
    grid-template-columns: minmax(0, 1fr) auto auto;
    gap: 0 var(--space-3);
    padding-bottom: var(--space-3);
  }

  .row + .row {
    padding-top: var(--space-2);
    border-top: 1px solid var(--color-line);
  }

  .row .inp {
    grid-row: 2;
    grid-column: 1 / -1;
  }

  .show {
    min-height: 44px;
  }
}
</style>
